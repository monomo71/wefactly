import "server-only";

import { and, desc, eq, gt, gte, inArray, isNotNull, isNull, lt, ne, or, sql } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import { invoice, invoicePayment, notification, organization, plan, subscription, subscriptionPayment } from "@/db/schema";
import { createPlanInvoice, inclVat, mailPlanInvoice } from "@/lib/billing/invoices";
import { type Billing, getBilling } from "@/lib/billing/settings";
import { addDays, addMonths, currentHour, formatDate, MAIL_HOUR, today } from "@/lib/dates";
import { missingOfCustomer } from "@/lib/invoice-finalize";
import { appUrl } from "@/lib/mail/account";
import { sendPlanFailedMail, sendPlanReminderMail, sendPlanRenewalMail } from "@/lib/mail/platform";
import { webhookUrl } from "@/lib/online-payments";
import { createMollieCustomer, createMolliePayment, findMollieMandate, getMolliePayment, listMollieCustomerPayments, PaymentError, type ProviderPayment, revokeMollieMandate } from "@/lib/online-payments/mollie";
import { toEuros, updateSettlement } from "@/lib/payments";
import { type Term, termPrice, terms } from "@/lib/plan-prices";
import { getPlanSettings, GRACE_DAYS, hasGift, isInGrace, isRunning } from "@/lib/plans";
import { formatEuro } from "@/lib/price";
import { getOwners, getRestriction } from "@/lib/restrictions";
import { getSettings } from "@/lib/settings";

/** Betaalde pakketten: kiezen, betalen, verlengen en opzeggen. weFactly houdt zelf bij wanneer er verlengd wordt; Mollie schrijft alleen af. */

type Organization = { id: string; name: string };
type Failure = { ok: false; message: string };
type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Zoveel dagen vooraf krijgen de eigenaars bericht dat er wordt afgeschreven. */
export const NOTICE_DAYS = 7;
const MAX_ATTEMPTS_PER_HOUR = 20;
const GIVE_UP_DAYS = 30;
const PATH = "/instellingen/pakket";
const fail = (message: string): Failure => ({ ok: false, message });
const later = fail("Betalen lukt nu niet. Probeer het later opnieuw.");
const months = (term: Term) => 12 / terms[term].payments;
const periodFrom = (start: string, term: Term) => ({ start, end: addDays(addMonths(start, months(term)), -1) });
const euro = (cents: number) => formatEuro(cents / 100);
const dayOf = (moment: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Amsterdam" }).format(moment);
const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

export async function getSubscription(organizationId: string) {
  const [row] = await db.select().from(subscription).where(eq(subscription.organizationId, organizationId));
  return row ?? null;
}

const lockSubscription = async (tx: Transaction, organizationId: string) => (await tx.select().from(subscription).where(eq(subscription.organizationId, organizationId)).for("update"))[0];

/** Een pakket dat klanten zelf kunnen kiezen en betalen, met het bedrag voor deze termijn. Bundels volgen als er modules zijn. */
async function getOffer(planId: string, term: Term) {
  const [found] = await db.select().from(plan).where(and(eq(plan.id, planId), eq(plan.isPublic, true), inArray(plan.kind, ["basic", "all"]), gt(plan.yearPrice, 0)));
  return found ? { plan: found, amount: termPrice(found.yearPrice, term, await getPlanSettings()) } : null;
}

/** De gemiste verlenging alsnog, tegen de prijs die was afgesproken. */
async function getMissedOffer(organizationId: string) {
  const own = await getSubscription(organizationId);
  if (!own || !isInGrace(own) || !own.renewPlanId || !own.renewTerm || own.renewAmount === null) return null;
  const [found] = await db.select().from(plan).where(eq(plan.id, own.renewPlanId));
  return { offer: { plan: found, amount: own.renewAmount }, term: own.renewTerm };
}

/** Betaalt een mislukte verlenging opnieuw. */
export async function payMissedRenewal(buyer: Organization) {
  const missed = await getMissedOffer(buyer.id);
  if (!missed) return fail("Er staat geen betaling meer open. Vernieuw de pagina.");
  return startPayment(buyer, missed.offer, missed.term);
}

/** Begint de eerste betaling voor een pakket dat de klant zelf kiest. */
export async function startSubscription(buyer: Organization, planId: string, term: Term) {
  return startPayment(buyer, await getOffer(planId, term), term);
}

/** Begint een betaling door de klant zelf. Daarmee geeft de klant ook de machtiging voor het verlengen. */
async function startPayment(buyer: Organization, offer: Awaited<ReturnType<typeof getOffer>>, term: Term): Promise<{ ok: true; url: string } | Failure> {
  const [billing, planSettings, details, owners] = await Promise.all([getBilling(), getPlanSettings(), getSettings(buyer), getOwners(buyer.id)]);
  if (!planSettings.isEnabled || !billing) return fail("Zelf een pakket betalen kan nog niet.");
  if (billing.seller.id === buyer.id) return fail("Dit is het bedrijf van weFactly zelf. Daarvoor geldt geen limiet.");
  if (!offer) return fail("Dit pakket is niet meer te kiezen. Vernieuw de pagina.");
  const planId = offer.plan.id;
  const missing = missingOfCustomer(details);
  if (missing.length > 0) return fail(`Voor de factuur missen we nog gegevens van je bedrijf: ${missing.join(", ")}. Vul die aan bij Instellingen > Bedrijf.`);
  if (details.country !== "NL") return fail("Zelf betalen kan nu alleen voor bedrijven in Nederland. Vraag het pakket aan bij de beheerder van weFactly.");

  try {
    // Misschien is er net betaald, of kan de klant verder waar die was gebleven.
    const checkouts = new Map<string, string>();
    for (const row of await listOpen(buyer.id)) {
      const current = await syncPlanPayment(row.id);
      if (current?.status === "open" && current.checkoutUrl && row.kind === "first") checkouts.set(row.id, current.checkoutUrl);
    }
    return await db.transaction(async (tx) => {
      await tx.insert(subscription).values({ organizationId: buyer.id, isTest: billing.isTest }).onConflictDoNothing();
      // Vergrendeld, zodat twee keer klikken niet twee betalingen geeft.
      const current = await lockSubscription(tx, buyer.id);
      const recent = await tx.select().from(subscriptionPayment).where(and(eq(subscriptionPayment.organizationId, buyer.id), gt(subscriptionPayment.createdAt, new Date(Date.now() - 60 * 60_000))));
      if (!isInGrace(current) && (await isRunning(tx, buyer.id))) return fail("Je hebt al een betaald pakket. Vernieuw de pagina.");
      if (recent.length >= MAX_ATTEMPTS_PER_HOUR) return fail("Er is te vaak geprobeerd te betalen. Probeer het over een uur opnieuw.");

      const vatRate = (await getSettings(billing.seller)).defaultVatRate;
      const amounts = { amountExcl: offer.amount, amountIncl: inclVat(offer.amount, vatRate), vatRate };
      const isSame = (row: typeof subscriptionPayment.$inferSelect) => row.status === "open" && row.kind === "first" && row.planId === planId && row.term === term && row.amountIncl === amounts.amountIncl;
      const open = await tx.select().from(subscriptionPayment).where(and(eq(subscriptionPayment.organizationId, buyer.id), eq(subscriptionPayment.status, "open")));
      for (const row of open.filter(isSame)) {
        const url = checkouts.get(row.id) ?? (await getMolliePayment(billing.key, row.providerId)).checkoutUrl;
        if (url) return { ok: true as const, url };
      }

      let customerId = current.providerCustomerId;
      if (!customerId) {
        customerId = await createMollieCustomer(billing.key, { name: details.companyName || buyer.name, email: details.email || (owners[0]?.email ?? "") });
        await tx.update(subscription).set({ providerCustomerId: customerId }).where(eq(subscription.organizationId, buyer.id));
      }
      const created = await createMolliePayment(billing.key, {
        amount: amounts.amountIncl,
        description: `weFactly ${offer.plan.name}, ${terms[term].label.toLowerCase()}`,
        redirectUrl: `${appUrl()}${PATH}?terug=1`,
        webhookUrl: webhookUrl(),
        customerId,
        sequenceType: "first",
        metadata: { pakket: planId },
      });
      if (!created.checkoutUrl) throw new PaymentError("Mollie gaf geen betaalpagina terug.");
      await tx.insert(subscriptionPayment).values({ organizationId: buyer.id, planId, term, kind: "first", providerId: created.id, isTest: billing.isTest, ...amounts });
      return { ok: true as const, url: created.checkoutUrl };
    });
  } catch (error) {
    if (!(error instanceof PaymentError)) throw error;
    return later;
  }
}

/** Weigert Mollie, dan is er geen machtiging. Is Mollie niet bereikbaar, dan proberen we het later opnieuw. */
function ignoreRefusal(error: unknown) {
  if (error instanceof PaymentError && error.isRefused) return null;
  throw error;
}

const listOpen = (organizationId?: string) =>
  db
    .select({ id: subscriptionPayment.id, kind: subscriptionPayment.kind })
    .from(subscriptionPayment)
    .where(and(eq(subscriptionPayment.status, "open"), organizationId ? eq(subscriptionPayment.organizationId, organizationId) : undefined))
    .orderBy(desc(subscriptionPayment.createdAt))
    .limit(200);

/**
 * De periode waarvoor de klant net zelf heeft betaald. Loopt er nog een betaalde periode, dan komt deze erachteraan.
 * Na een mislukte verlenging telt de tijd die het bedrijf het pakket hield mee, tenzij er dan meteen weer moet worden afgeschreven.
 */
function nextPeriod(own: typeof subscription.$inferSelect, term: Term) {
  if (own.paidUntil && own.paidUntil >= today()) return periodFrom(addDays(own.paidUntil, 1), term);
  const missed = own.paidUntil && isInGrace(own) ? periodFrom(addDays(own.paidUntil, 1), term) : null;
  return missed && missed.end >= addDays(today(), NOTICE_DAYS) ? missed : periodFrom(today(), term);
}

/** Boekt een nieuwe betaling op de factuur die na het terugboeken weer openstaat. Zo komt er geen tweede factuur voor dezelfde periode. */
async function settleReturnedInvoice(tx: Transaction, seller: Organization, row: typeof subscriptionPayment.$inferSelect, period: { start: string; end: string }, paidOn: string) {
  const [earlier] = await tx
    .select({ invoiceId: invoice.id, number: invoice.number })
    .from(subscriptionPayment)
    .innerJoin(invoice, and(eq(invoice.id, subscriptionPayment.invoiceId), eq(invoice.organizationId, seller.id), eq(invoice.status, "final"), isNull(invoice.settledOn)))
    .where(
      and(
        eq(subscriptionPayment.organizationId, row.organizationId),
        eq(subscriptionPayment.planId, row.planId),
        eq(subscriptionPayment.term, row.term),
        eq(subscriptionPayment.periodStart, period.start),
        eq(subscriptionPayment.periodEnd, period.end),
        eq(subscriptionPayment.amountIncl, row.amountIncl),
        gte(subscriptionPayment.returned, subscriptionPayment.amountIncl),
      ),
    )
    .limit(1);
  if (!earlier) return null;
  const [booking] = await tx
    .insert(invoicePayment)
    .values({ organizationId: seller.id, invoiceId: earlier.invoiceId, amount: toEuros(row.amountIncl), paidOn, method: "online", createdByName: "Mollie" })
    .returning({ id: invoicePayment.id });
  await updateSettlement(tx, seller.id, earlier.invoiceId);
  return { invoiceId: earlier.invoiceId, bookingId: booking.id, number: earlier.number };
}

/** Geeft na een mislukte betaling nog een aantal dagen de tijd. Wie al had opgezegd krijgt geen uitstel. */
async function startGrace(tx: Transaction, own: typeof subscription.$inferSelect) {
  const { graceDays } = await getPlanSettings();
  const graceUntil = own.canceledAt || graceDays === 0 ? null : addDays(today(), graceDays);
  await tx.update(subscription).set({ renewalFailedAt: new Date(), graceUntil, graceStep: 0 }).where(eq(subscription.organizationId, own.organizationId));
  return graceUntil;
}

/**
 * Haalt de stand op bij Mollie en verwerkt wat er is veranderd. Mag altijd en zo vaak als nodig worden aangeroepen:
 * de melding van Mollie, de klant die terugkomt en de automaat gebruiken allemaal deze functie.
 */
export async function syncPlanPayment(id: string): Promise<ProviderPayment | null> {
  const [known] = await db.select().from(subscriptionPayment).where(eq(subscriptionPayment.id, id));
  if (!known) return null;
  const billing = await getBilling();
  if (!billing || billing.isTest !== known.isTest) throw new PaymentError("Betalen voor pakketten is niet ingesteld.");
  const current = await getMolliePayment(billing.key, known.providerId);
  const [buyer] = await db.select({ id: organization.id, name: organization.name }).from(organization).where(eq(organization.id, known.organizationId));
  const owner = await getSubscription(known.organizationId);
  if (!buyer || !owner) return null;
  const mandate = current.status === "paid" && known.kind === "first" && known.status !== "paid" && owner.providerCustomerId ? await findMollieMandate(billing.key, owner.providerCustomerId).catch(ignoreRefusal) : null;

  const outcome = await db.transaction(async (tx) => {
    const own = await lockSubscription(tx, buyer.id);
    const [row] = await tx.select().from(subscriptionPayment).where(eq(subscriptionPayment.id, id)).for("update");
    if (!own || !row) return {};
    const ofPayment = eq(subscriptionPayment.id, id);
    const ofOwn = eq(subscription.organizationId, buyer.id);
    let mailInvoice: { seller: Organization; id: string } | undefined;
    let failed: Failed | undefined;
    const failure = (graceUntil: string | null): Failed => ({ planId: row.planId, amountIncl: row.amountIncl, graceUntil, key: id });
    let { periodStart, periodEnd, sellerId, invoiceId, bookingId } = row;
    let paidUntil = own.paidUntil;

    if (current.status === "paid" && row.status !== "paid") {
      const paidOn = dayOf(current.paidAt ?? new Date());
      const period = row.periodStart ? periodFrom(row.periodStart, row.term) : nextPeriod(own, row.term);
      periodStart = period.start;
      periodEnd = paidUntil = period.end;
      const reused = await settleReturnedInvoice(tx, billing.seller, row, period, paidOn);
      const made = reused ? { ...reused, customerId: own.customerId } : await createPlanInvoice(tx, billing.seller, buyer, own, row, period, paidOn);
      ({ invoiceId, bookingId } = made);
      sellerId = billing.seller.id;
      if (made.number) mailInvoice = { seller: billing.seller, id: made.invoiceId };
      await tx
        .update(subscription)
        .set({
          planId: row.planId,
          paidUntil,
          customerId: made.customerId,
          renewalFailedAt: null,
          graceUntil: null,
          graceStep: 0,
          ...(row.kind === "first" ? { mandateId: mandate?.id ?? null, renewPlanId: row.planId, renewTerm: row.term, renewAmount: row.amountExcl, canceledAt: null, noticedFor: null } : {}),
        })
        .where(ofOwn);
      await tx
        .insert(notification)
        .values({
          organizationId: billing.seller.id,
          kind: "payment_received",
          subjectKey: id,
          title: `${buyer.name} heeft een pakket betaald${row.isTest ? " (test)" : ""}`,
          body: `${euro(row.amountIncl)} inclusief btw. ${reused ? `Factuur ${made.number} is nu betaald.` : made.number ? `Factuur ${made.number} is gemaakt.` : row.isTest ? "Er staat een conceptfactuur klaar, die mag weg." : "Er staat een conceptfactuur klaar. Vul de ontbrekende gegevens aan en maak hem definitief."}`,
          href: `/facturen?bekijk=${made.invoiceId}`,
        })
        .onConflictDoNothing();
    }

    if (current.status === "failed" && row.status === "open" && row.kind === "recurring") {
      failed = failure(await startGrace(tx, own));
    }

    if (current.status === "paid" && current.returned !== row.returned) {
      if (bookingId && invoiceId && sellerId) {
        await tx
          .update(invoicePayment)
          .set({ amount: toEuros(Math.max(0, row.amountIncl - current.returned)) })
          .where(and(eq(invoicePayment.id, bookingId), eq(invoicePayment.organizationId, sellerId)));
        await updateSettlement(tx, sellerId, invoiceId);
        await tx
          .insert(notification)
          .values({
            organizationId: sellerId,
            kind: "payment_returned",
            subjectKey: `${id}:${current.returned}`,
            title: `Betaling van ${buyer.name} is teruggegaan`,
            body: `Van de betaling voor het pakket is in totaal ${euro(current.returned)} terugbetaald of teruggeboekt.`,
            href: `/facturen?bekijk=${invoiceId}`,
          })
          .onConflictDoNothing();
      }
      // Alles terug betekent: niet betaald. Een latere periode die wel is betaald blijft staan.
      if (current.returned >= row.amountIncl && row.returned < row.amountIncl && periodStart && paidUntil === periodEnd) {
        await tx.update(subscription).set({ paidUntil: addDays(periodStart, -1) }).where(ofOwn);
        // Heeft de eigenaar van weFactly het zelf teruggegeven, dan stopt het pakket en is er niets meer te betalen.
        if (current.chargedBack > 0) failed = failure(await startGrace(tx, own));
        else await tx.update(subscription).set({ canceledAt: own.canceledAt ?? new Date() }).where(ofOwn);
      }
    }
    await tx.update(subscriptionPayment).set({ status: current.status, returned: current.returned, periodStart, periodEnd, sellerId, invoiceId, bookingId }).where(ofPayment);
    return { mailInvoice, failed };
  });

  if (outcome.mailInvoice) await mailPlanInvoice(outcome.mailInvoice.seller, outcome.mailInvoice.id);
  if (outcome.failed) await reportFailure(buyer, outcome.failed);
  return current;
}

type Failed = { planId: string; amountIncl: number; graceUntil: string | null; key: string };

async function reportFailure(buyer: Organization, { planId, amountIncl, graceUntil, key }: Failed) {
  const [found] = await db.select({ name: plan.name }).from(plan).where(eq(plan.id, planId));
  const name = found?.name ?? "";
  const until = graceUntil && formatDate(graceUntil, "long");
  await notifyBuyer(buyer.id, key, "De betaling van je pakket is niet gelukt", until ? `Je houdt ${name} tot en met ${until}. Betaal voor die tijd opnieuw om verder te gaan.` : `Je hebt nu het gratis pakket. Kies ${name} opnieuw om verder te gaan.`);
  const gevolg = until ? `${buyer.name} houdt het pakket nog tot en met ${until}. Betaal voor die tijd, dan merk je er niets van.` : `${buyer.name} heeft daarom nu het gratis pakket. Kies je pakket opnieuw en betaal, dan kun je meteen weer verder.`;
  for (const person of await getOwners(buyer.id)) await sendPlanFailedMail(person, { organisatie: buyer.name, pakket: name, bedrag: euro(amountIncl), gevolg });
}

const notifyBuyer = (organizationId: string, subjectKey: string, title: string, body: string) =>
  db.insert(notification).values({ organizationId, kind: "plan_failed", subjectKey, title, body, href: PATH }).onConflictDoNothing();

/** Controleert betalingen die nog openstaan, voor als een melding van Mollie niet is aangekomen. */
export async function syncPlanPayments(organizationId?: string) {
  await db
    .update(subscriptionPayment)
    .set({ status: "failed" })
    .where(and(eq(subscriptionPayment.status, "open"), eq(subscriptionPayment.kind, "first"), lt(subscriptionPayment.createdAt, new Date(Date.now() - GIVE_UP_DAYS * 86_400_000))));
  for (const { id } of await listOpen(organizationId)) {
    try {
      await syncPlanPayment(id);
    } catch (error) {
      if (!(error instanceof PaymentError)) throw error;
    }
  }
}

const gone = fail("Er loopt geen betaald pakket meer. Vernieuw de pagina.");

/** Stopt het verlengen. Wat is betaald loopt gewoon door. Na een mislukte betaling stopt het pakket meteen, want daar is niet voor betaald. */
export async function cancelSubscription(organizationId: string): Promise<{ ok: true } | Failure> {
  const rows = await db
    .update(subscription)
    .set({ canceledAt: new Date(), graceUntil: null })
    .where(and(eq(subscription.organizationId, organizationId), isNotNull(subscription.paidUntil), isNull(subscription.canceledAt)))
    .returning({ id: subscription.organizationId });
  return rows.length > 0 ? { ok: true } : gone;
}

/** Draait opzeggen terug, zolang de betaalde periode nog loopt. */
export async function resumeSubscription(organizationId: string): Promise<{ ok: true } | Failure> {
  const rows = await db
    .update(subscription)
    .set({ canceledAt: null })
    .where(and(eq(subscription.organizationId, organizationId), gte(subscription.paidUntil, today()), isNotNull(subscription.canceledAt), isNotNull(subscription.mandateId)))
    .returning({ id: subscription.organizationId });
  return rows.length > 0 ? { ok: true } : gone;
}

/** Kiest een ander pakket of een andere termijn. Dat gaat in bij de volgende verlenging, tegen de prijs van nu. */
export async function changeRenewal(organizationId: string, planId: string, term: Term): Promise<{ ok: true } | Failure> {
  const offer = await getOffer(planId, term);
  if (!offer) return fail("Dit pakket is niet meer te kiezen. Vernieuw de pagina.");
  const rows = await db
    .update(subscription)
    // Het bedrag kan anders zijn, dus de aankondiging gaat opnieuw.
    .set({ renewPlanId: planId, renewTerm: term, renewAmount: offer.amount, noticedFor: null })
    .where(and(eq(subscription.organizationId, organizationId), gte(subscription.paidUntil, today()), isNull(subscription.canceledAt)))
    .returning({ id: subscription.organizationId });
  return rows.length > 0 ? { ok: true } : gone;
}

/** Trekt de machtiging in, zodat er nooit meer kan worden afgeschreven. */
export async function revokeMandate(organizationId: string) {
  const [own, billing] = await Promise.all([getSubscription(organizationId), getBilling()]);
  if (!own?.mandateId || !own.providerCustomerId || !billing || billing.isTest !== own.isTest) return;
  try {
    await revokeMollieMandate(billing.key, own.providerCustomerId, own.mandateId);
  } catch (error) {
    // Weigert Mollie, dan bestaat de machtiging daar al niet meer.
    if (!(error instanceof PaymentError)) throw error;
    if (!error.isRefused) return;
  }
  await db.update(subscription).set({ mandateId: null }).where(and(eq(subscription.organizationId, organizationId), eq(subscription.mandateId, own.mandateId)));
}

const renewing = and(isNull(subscription.canceledAt), isNull(subscription.renewalFailedAt), isNotNull(subscription.renewTerm));
type Candidate = { own: typeof subscription.$inferSelect; buyer: Organization };

async function announce({ own, buyer }: Candidate, billing: Billing) {
  if (!own.renewPlanId || !own.renewTerm || own.renewAmount === null || !own.paidUntil) return;
  const isUnchanged = and(eq(subscription.organizationId, buyer.id), eq(subscription.paidUntil, own.paidUntil), renewing);
  // Eerst vastleggen, zodat niemand het bericht twee keer krijgt.
  const claimed = await db
    .update(subscription)
    .set({ noticedFor: own.paidUntil })
    .where(and(isUnchanged, or(isNull(subscription.noticedFor), ne(subscription.noticedFor, own.paidUntil))))
    .returning({ id: subscription.organizationId });
  if (claimed.length === 0) return;
  const [[next], { defaultVatRate }] = await Promise.all([db.select({ name: plan.name }).from(plan).where(eq(plan.id, own.renewPlanId)), getSettings(billing.seller)]);
  const values = { organisatie: buyer.name, pakket: `${next.name}, ${terms[own.renewTerm].label.toLowerCase()}`, bedrag: euro(inclVat(own.renewAmount, defaultVatRate)), verlengdatum: formatDate(addDays(own.paidUntil, 1), "long") };
  let isSent = false;
  for (const person of await getOwners(buyer.id)) isSent = (await sendPlanRenewalMail(person, values)) || isSent;
  if (!isSent) await db.update(subscription).set({ noticedFor: own.noticedFor }).where(isUnchanged);
}

const metadataSchema = z.object({ verlenging: z.string() });

/** Schrijft de volgende periode af. Zolang de betaling loopt, houdt het bedrijf het pakket. */
async function renew(buyer: Organization, billing: Billing) {
  const failed = await db.transaction(async (tx) => {
    const own = await lockSubscription(tx, buyer.id);
    const { renewPlanId, renewTerm, renewAmount, paidUntil, providerCustomerId } = own;
    if (!renewPlanId || !renewTerm || renewAmount === null || !paidUntil || !providerCustomerId || paidUntil >= today() || own.canceledAt || own.renewalFailedAt) return null;
    const open = await tx.$count(subscriptionPayment, and(eq(subscriptionPayment.organizationId, buyer.id), eq(subscriptionPayment.status, "open"), eq(subscriptionPayment.kind, "recurring")));
    if (open > 0) return null;

    const vatRate = (await getSettings(billing.seller)).defaultVatRate;
    const amountIncl = inclVat(renewAmount, vatRate);
    const mandate = await findMollieMandate(billing.key, providerCustomerId).catch(ignoreRefusal);
    if (mandate?.status === "pending") return null;
    const refuse = async (): Promise<Failed> => {
      await tx.update(subscription).set({ mandateId: mandate?.id ?? null }).where(eq(subscription.organizationId, buyer.id));
      return { planId: renewPlanId, amountIncl, graceUntil: await startGrace(tx, own), key: `${buyer.id}:${paidUntil}` };
    };
    if (!mandate) return refuse();

    // Na een storing of een teruggezette back-up kan er al zijn afgeschreven zonder dat het hier staat.
    const reference = addDays(paidUntil, 1);
    const known = new Set((await tx.select({ id: subscriptionPayment.providerId }).from(subscriptionPayment).where(eq(subscriptionPayment.organizationId, buyer.id))).map((row) => row.id));
    const taken = (await listMollieCustomerPayments(billing.key, providerCustomerId)).find((item) => !known.has(item.id) && item.status !== "failed" && metadataSchema.safeParse(item.metadata).data?.verlenging === reference);
    let payment = taken;
    if (!payment) {
      try {
        payment = await createMolliePayment(
          billing.key,
          {
            amount: amountIncl,
            description: `weFactly ${terms[renewTerm].label.toLowerCase()}, vanaf ${formatDate(reference)}`,
            webhookUrl: webhookUrl(),
            customerId: providerCustomerId,
            mandateId: mandate.id,
            sequenceType: "recurring",
            metadata: { verlenging: reference },
          },
          `${buyer.id}:${reference}`,
        );
      } catch (error) {
        if (error instanceof PaymentError && error.isRefused) return refuse();
        throw error;
      }
    }
    // Stond het verlengen een tijd stil, dan begint de nieuwe periode vandaag en betaalt niemand voor dagen zonder pakket.
    const wasStopped = paidUntil < addDays(today(), -GRACE_DAYS);
    const period = periodFrom(wasStopped ? today() : reference, renewTerm);
    await tx.update(subscription).set({ mandateId: mandate.id }).where(eq(subscription.organizationId, buyer.id));
    await tx
      .insert(subscriptionPayment)
      .values({ organizationId: buyer.id, planId: renewPlanId, term: renewTerm, kind: "recurring", providerId: payment.id, isTest: billing.isTest, amountExcl: renewAmount, amountIncl, vatRate, periodStart: period.start, periodEnd: period.end })
      .onConflictDoNothing();
    return null;
  });
  if (failed) await reportFailure(buyer, failed);
}

/** Herinnert de eigenaars halverwege en op de laatste dag aan een mislukte betaling, en meldt daarna dat het pakket is gestopt. */
async function remindUnpaid({ own, buyer }: Candidate, billing: Billing) {
  const { graceUntil, renewalFailedAt, renewPlanId, renewAmount } = own;
  if (!graceUntil || !renewalFailedAt || !renewPlanId || renewAmount === null) return;
  const left = daysBetween(today(), graceUntil);
  const failedOn = dayOf(renewalFailedAt);
  const half = Math.floor(daysBetween(failedOn, graceUntil) / 2);
  const step = left < 0 ? 3 : left === 0 ? 2 : half > 0 && today() >= addDays(failedOn, half) ? 1 : 0;
  if (step <= own.graceStep || (step < 3 && currentHour() < MAIL_HOUR)) return;
  const isUnchanged = and(eq(subscription.organizationId, buyer.id), eq(subscription.graceUntil, graceUntil), isNotNull(subscription.renewalFailedAt), isNull(subscription.canceledAt));
  // Eerst vastleggen, zodat niemand het bericht twee keer krijgt.
  const claimed = await db.update(subscription).set({ graceStep: step }).where(and(isUnchanged, eq(subscription.graceStep, own.graceStep))).returning({ id: subscription.organizationId });
  if (claimed.length === 0) return;
  const [[missed], { defaultVatRate }] = await Promise.all([db.select({ name: plan.name }).from(plan).where(eq(plan.id, renewPlanId)), getSettings(billing.seller)]);
  if (step === 3) {
    await notifyBuyer(buyer.id, `${buyer.id}:gestopt:${graceUntil}`, "Je pakket is gestopt", `De betaling voor ${missed.name} is niet binnen. Je hebt nu het gratis pakket. Kies ${missed.name} opnieuw om verder te gaan; al je gegevens zijn er nog.`);
    return;
  }
  const values = { organisatie: buyer.name, pakket: missed.name, bedrag: euro(inclVat(renewAmount, defaultVatRate)), einddatum: formatDate(graceUntil, "long") };
  let isSent = false;
  for (const person of await getOwners(buyer.id)) isSent = (await sendPlanReminderMail(person, values)) || isSent;
  if (!isSent) await db.update(subscription).set({ graceStep: own.graceStep }).where(and(isUnchanged, eq(subscription.graceStep, step)));
}

/** Kondigt verlengingen aan, schrijft af wat aan de beurt is en ruimt machtigingen op. Draait mee met de automatische taken. */
export async function runSubscriptions() {
  await syncPlanPayments();
  const [billing, { isEnabled }] = await Promise.all([getBilling(), getPlanSettings()]);
  if (!billing) return;
  const each = async (rows: Candidate[], work: (row: Candidate) => Promise<void>) => {
    for (const row of rows) {
      try {
        await work(row);
      } catch (error) {
        // Een probleem bij één bedrijf mag de andere niet ophouden.
        console.error("Pakket verlengen mislukt", row.buyer.id, error);
      }
    }
  };
  const find = (where: ReturnType<typeof and>) =>
    db
      .select({ own: subscription, buyer: { id: organization.id, name: organization.name } })
      .from(subscription)
      .innerJoin(organization, eq(organization.id, subscription.organizationId))
      .where(and(eq(subscription.isTest, billing.isTest), ne(organization.id, billing.seller.id), where));

  // Opgezegd en voorbij: er mag niet meer worden afgeschreven.
  const ended = and(isNotNull(subscription.canceledAt), isNotNull(subscription.mandateId), lt(subscription.paidUntil, today()));
  await each(await find(ended), async ({ buyer }) => {
    if (!(await isRunning(db, buyer.id))) await revokeMandate(buyer.id);
  });
  // Zonder pakketten wordt er niets afgeschreven. Ook niet bij een bedrijf dat stilstaat of een pakket cadeau heeft.
  if (!isEnabled) return;
  const mayCharge = async ({ buyer }: Candidate) => !(await getRestriction(buyer.id)) && !(await hasGift(buyer.id));
  await each(await find(and(renewing, gte(subscription.paidUntil, today()), lt(subscription.paidUntil, addDays(today(), NOTICE_DAYS)), or(isNull(subscription.noticedFor), sql`${subscription.noticedFor} <> ${subscription.paidUntil}`))), async (row) => {
    if (await mayCharge(row)) await announce(row, billing);
  });
  await each(await find(and(renewing, lt(subscription.paidUntil, today()))), async (row) => {
    if (await mayCharge(row)) await renew(row.buyer, billing);
  });
  await each(await find(and(isNotNull(subscription.renewalFailedAt), isNull(subscription.canceledAt), isNotNull(subscription.graceUntil), lt(subscription.graceStep, 3))), async (row) => {
    if (await mayCharge(row)) await remindUnpaid(row, billing);
  });
}

/** De betalingen die het bedrijf zelf mag zien, de nieuwste eerst. */
export async function listPlanPayments(organizationId: string) {
  return db
    .select({
      id: subscriptionPayment.id,
      kind: subscriptionPayment.kind,
      status: subscriptionPayment.status,
      term: subscriptionPayment.term,
      amountIncl: subscriptionPayment.amountIncl,
      returned: subscriptionPayment.returned,
      periodStart: subscriptionPayment.periodStart,
      periodEnd: subscriptionPayment.periodEnd,
      createdAt: subscriptionPayment.createdAt,
      planName: plan.name,
      invoiceNumber: invoice.number,
    })
    .from(subscriptionPayment)
    .innerJoin(plan, eq(plan.id, subscriptionPayment.planId))
    .leftJoin(invoice, and(eq(invoice.id, subscriptionPayment.invoiceId), eq(invoice.organizationId, subscriptionPayment.sellerId)))
    .where(eq(subscriptionPayment.organizationId, organizationId))
    .orderBy(desc(subscriptionPayment.createdAt))
    .limit(60);
}

/** Verwijst naar de factuur bij een eigen betaling, of null als die er niet is. */
export async function getPlanInvoice(organizationId: string, paymentId: string) {
  const [found] = await db
    .select({ invoiceId: invoice.id, seller: { id: organization.id, name: organization.name } })
    .from(subscriptionPayment)
    .innerJoin(invoice, and(eq(invoice.id, subscriptionPayment.invoiceId), eq(invoice.organizationId, subscriptionPayment.sellerId), eq(invoice.status, "final")))
    .innerJoin(organization, eq(organization.id, invoice.organizationId))
    .where(and(eq(subscriptionPayment.id, paymentId), eq(subscriptionPayment.organizationId, organizationId)));
  return found ?? null;
}
