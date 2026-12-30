import "server-only";

import { randomBytes } from "node:crypto";
import { isIP } from "node:net";
import { and, desc, eq, gt, isNull, lt } from "drizzle-orm";

import { db, type Reader } from "@/db";
import { invoice, invoicePayment, notification, onlinePayment, organization, paymentAccount } from "@/db/schema";
import { openAmount, openDeposit, toDueFields } from "@/lib/invoice";
import { appUrl, getMailAccount } from "@/lib/mail/account";
import { composeDocument, deliverDocument, getRecipient, loadDocument } from "@/lib/mail/documents";
import { createMolliePayment, getMolliePayment, PaymentError } from "@/lib/online-payments/mollie";
import { toCents, toEuros, updateSettlement } from "@/lib/payments";
import { formatEuro } from "@/lib/price";
import { getOpenCosts } from "@/lib/reminder-store";
import { getRestriction } from "@/lib/restrictions";
import { decrypt } from "@/lib/secrets";

/** Facturen online laten betalen. De link gaat naar een eigen pagina, zodat het bedrag altijd klopt met wat er op dat moment openstaat. */

export const paymentContext = (organizationId: string) => `payment:mollie:${organizationId}`;

export async function getPaymentAccount(organizationId: string) {
  const [row] = await db
    .select()
    .from(paymentAccount)
    .where(and(eq(paymentAccount.organizationId, organizationId), eq(paymentAccount.provider, "mollie")));
  return row ?? null;
}

async function requireKey(organizationId: string) {
  const account = await getPaymentAccount(organizationId);
  const key = account && decrypt(account.secret, paymentContext(organizationId));
  if (!account || !key) throw new PaymentError("Online betalen is op dit moment niet mogelijk.");
  return { account, key };
}

export const payUrl = (token: string) => `${appUrl()}/betalen/${token}`;
export const isPayToken = (token: string) => /^[A-Za-z0-9_-]{32}$/.test(token);

/** De betaallink van een factuur, of null als er niets online te betalen is. */
export async function getPayLink(organizationId: string, invoiceId: string) {
  if (!(await getPaymentAccount(organizationId))) return null;
  const ofInvoice = and(eq(invoice.id, invoiceId), eq(invoice.organizationId, organizationId));
  const [found] = await db.select().from(invoice).where(ofInvoice);
  if (!found || found.status !== "final" || found.creditsInvoiceId || openAmount(toDueFields(found)) <= 0) return null;
  if (found.payToken) return payUrl(found.payToken);
  await db.update(invoice).set({ payToken: randomBytes(24).toString("base64url") }).where(and(ofInvoice, isNull(invoice.payToken)));
  const [{ payToken }] = await db.select({ payToken: invoice.payToken }).from(invoice).where(ofInvoice);
  return payToken && payUrl(payToken);
}

/** Alles voor de betaalpagina. Bedragen in centen. */
export async function getPayable(token: string, from: Reader = db) {
  if (!isPayToken(token)) return null;
  const [found] = await from
    .select({ invoice, organization: { id: organization.id, name: organization.name } })
    .from(invoice)
    .innerJoin(organization, eq(organization.id, invoice.organizationId))
    .where(eq(invoice.payToken, token));
  if (!found) return null;
  const fields = toDueFields(found.invoice);
  const open = Math.max(0, toCents(openAmount(fields)));
  const costs = open > 0 ? toCents(await getOpenCosts(from, found.organization.id, found.invoice.id)) : 0;
  const deposit = Math.min(open, toCents(openDeposit(fields)));
  return { ...found, open, costs, all: open + costs, deposit: deposit > 0 && deposit < open ? deposit : null };
}

/** Mollie kan alleen een adres op internet bereiken. Zonder melding controleert weFactly de betaling zelf. */
export function webhookUrl() {
  const { hostname, protocol } = new URL(appUrl());
  const isPublic = protocol === "https:" && hostname.includes(".") && !isIP(hostname) && !hostname.startsWith("[") && !/\.(local|localhost|internal|test|lan)$/.test(hostname);
  return isPublic ? `${appUrl()}/api/betalingen/mollie` : undefined;
}

const MAX_ATTEMPTS_PER_HOUR = 20;

/** Begint een betaling en geeft het adres van de betaalpagina bij Mollie. */
export async function startOnlinePayment(token: string, choice: "deposit" | "all"): Promise<{ ok: true; url: string } | { ok: false; message: string }> {
  const first = await getPayable(token);
  if (!first) return { ok: false, message: "Deze betaallink bestaat niet." };
  const organizationId = first.organization.id;
  if ((await getRestriction(organizationId))?.kind === "blocked") return { ok: false, message: "Betalen via deze link kan op dit moment niet." };
  try {
    const { account, key } = await requireKey(organizationId);
    // Haal eerst op wat er al loopt: misschien is er net betaald, of kan de klant verder waar die was gebleven.
    const running = await db
      .select()
      .from(onlinePayment)
      .where(and(eq(onlinePayment.organizationId, organizationId), eq(onlinePayment.invoiceId, first.invoice.id), eq(onlinePayment.status, "open"), eq(onlinePayment.isTest, account.isTest)))
      .orderBy(desc(onlinePayment.createdAt))
      .limit(5);
    const checkouts = new Map<string, string>();
    for (const row of running) {
      const current = await syncOnlinePayment(row.id);
      if (current?.status === "open" && current.checkoutUrl) checkouts.set(toEuros(current.amount), current.checkoutUrl);
    }

    return await db.transaction(async (tx) => {
      // Vergrendeld, zodat twee keer klikken niet twee betalingen geeft.
      await tx.select({ id: invoice.id }).from(invoice).where(eq(invoice.id, first.invoice.id)).for("update");
      const payable = await getPayable(token, tx);
      if (!payable || payable.all <= 0) return { ok: false as const, message: "Deze factuur is al betaald." };
      const amount = choice === "deposit" && payable.deposit ? payable.deposit : payable.all;
      const reusable = checkouts.get(toEuros(amount));
      if (reusable) return { ok: true as const, url: reusable };

      const ofInvoice = and(eq(onlinePayment.organizationId, organizationId), eq(onlinePayment.invoiceId, payable.invoice.id));
      const recent = await tx.select().from(onlinePayment).where(and(ofInvoice, gt(onlinePayment.createdAt, new Date(Date.now() - 60 * 60_000))));
      if (recent.length >= MAX_ATTEMPTS_PER_HOUR) return { ok: false as const, message: "Er is te vaak geprobeerd te betalen. Probeer het over een uur opnieuw." };
      const twin = recent.find((row) => row.status === "open" && toCents(row.amount) === amount && row.createdAt.getTime() > Date.now() - 60_000);
      if (twin) {
        const current = await getMolliePayment(key, twin.providerId);
        if (current.status === "open" && current.checkoutUrl) return { ok: true as const, url: current.checkoutUrl };
      }

      const created = await createMolliePayment(key, {
        amount,
        description: `${payable.invoice.parties?.company.name ?? payable.organization.name}, factuur ${payable.invoice.number}`,
        redirectUrl: `${payUrl(token)}?terug=1`,
        webhookUrl: webhookUrl(),
        metadata: { factuur: payable.invoice.number ?? "" },
      });
      if (!created.checkoutUrl) throw new PaymentError("Mollie gaf geen betaalpagina terug.");
      await tx.insert(onlinePayment).values({ organizationId, invoiceId: payable.invoice.id, provider: "mollie", providerId: created.id, isTest: account.isTest, amount: toEuros(amount) });
      return { ok: true as const, url: created.checkoutUrl };
    });
  } catch (error) {
    if (!(error instanceof PaymentError)) throw error;
    // De klant kan niets met technische details; die staan in het log van de server.
    return { ok: false, message: "Online betalen lukt nu niet. Probeer het later opnieuw of maak het bedrag zelf over." };
  }
}

/**
 * Haalt de stand op bij de betaaldienst en boekt wat er is veranderd. Mag altijd en zo vaak als nodig worden aangeroepen:
 * de melding van Mollie, de klant die terugkomt en de automaat gebruiken allemaal deze functie.
 */
export async function syncOnlinePayment(id: string) {
  const [known] = await db.select().from(onlinePayment).where(eq(onlinePayment.id, id));
  if (!known) return null;
  const { organizationId, invoiceId } = known;
  const { account, key } = await requireKey(organizationId);
  const current = await getMolliePayment(key, known.providerId);

  const isNewPayment = await db.transaction(async (tx) => {
    const [found] = await tx.select().from(invoice).where(and(eq(invoice.id, invoiceId), eq(invoice.organizationId, organizationId))).for("update");
    const [row] = await tx.select().from(onlinePayment).where(eq(onlinePayment.id, id)).for("update");
    if (!found || !row) return false;
    const notify = (kind: "payment_received" | "payment_returned", subjectKey: string, title: string, body: string) =>
      tx.insert(notification).values({ organizationId, kind, subjectKey, title, body, href: `/facturen?bekijk=${invoiceId}` }).onConflictDoNothing();
    const who = found.parties?.customer.name ?? "De klant";

    let { paymentId, bookedAmount, bookedCosts } = row;
    const isNew = current.status === "paid" && row.status !== "paid";
    if (isNew) {
      const open = Math.max(0, toCents(found.totalIncl) - toCents(found.paidTotal));
      const costs = toCents(await getOpenCosts(tx, organizationId, invoiceId));
      const onInvoice = Math.min(current.amount, open);
      const onCosts = Math.min(current.amount - onInvoice, costs);
      const excess = current.amount - onInvoice - onCosts;
      bookedAmount = toEuros(onInvoice);
      bookedCosts = toEuros(onCosts);
      if (onInvoice + onCosts > 0) {
        const paidOn = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Amsterdam" }).format(current.paidAt ?? new Date());
        const [booked] = await tx
          .insert(invoicePayment)
          .values({ organizationId, invoiceId, amount: bookedAmount, costs: bookedCosts, paidOn, method: "online", createdByName: row.isTest ? "Mollie (test)" : "Mollie" })
          .returning({ id: invoicePayment.id });
        paymentId = booked.id;
        await updateSettlement(tx, organizationId, invoiceId);
      }
      await notify(
        "payment_received",
        id,
        `Betaling ontvangen voor ${found.number}`,
        `${who} heeft ${formatEuro(current.amount / 100)} online betaald${row.isTest ? " (testbetaling)" : ""}.${excess > 0 ? ` Dat is ${formatEuro(excess / 100)} meer dan er openstond. Betaal dat terug in Mollie.` : ""}`,
      );
    }

    if (current.status === "paid" && current.returned !== toCents(row.returned)) {
      // Wat te veel was betaald gaat er eerst af, daarna de kosten en dan pas de factuur zelf.
      const invoicePart = toCents(bookedAmount);
      const kept = Math.max(0, Math.min(invoicePart + toCents(bookedCosts), current.amount - current.returned));
      if (paymentId) {
        await tx
          .update(invoicePayment)
          .set({ amount: toEuros(Math.min(invoicePart, kept)), costs: toEuros(kept - Math.min(invoicePart, kept)) })
          .where(and(eq(invoicePayment.id, paymentId), eq(invoicePayment.organizationId, organizationId)));
        await updateSettlement(tx, organizationId, invoiceId);
      }
      await notify(
        "payment_returned",
        `${id}:${current.returned}`,
        `Betaling van ${found.number} is teruggegaan`,
        `Van de online betaling van ${who} is in totaal ${formatEuro(current.returned / 100)} terugbetaald of teruggeboekt.`,
      );
    }
    await tx.update(onlinePayment).set({ status: current.status, returned: toEuros(current.returned), paymentId, bookedAmount, bookedCosts }).where(eq(onlinePayment.id, id));
    return isNew && paymentId !== null;
  });

  if (isNewPayment && account.thankCustomer) await thankCustomer(organizationId, invoiceId);
  return current;
}

/** De betaling is al geboekt, dus een mislukte bedankmail mag niets tegenhouden. Hij staat wel in het logboek. */
async function thankCustomer(organizationId: string, invoiceId: string) {
  try {
    const [owner] = await db.select({ id: organization.id, name: organization.name }).from(organization).where(eq(organization.id, organizationId));
    if (!owner || (await getRestriction(organizationId)) || !(await getMailAccount(organizationId))) return;
    const purpose = { type: "thanks" } as const;
    const document = await loadDocument(owner, "invoice", invoiceId, purpose);
    if (!document.ok) return;
    const to = await getRecipient(organizationId, "invoice", document.customerId);
    if (!to) return;
    const { subject, text } = await composeDocument(organizationId, document);
    const payLink = await getPayLink(organizationId, invoiceId);
    await deliverDocument({ organization: owner, kind: "invoice", id: invoiceId, document, purpose, to: [to], subject, message: text, sender: { id: null, name: "Automatisch" }, payLink });
  } catch (error) {
    console.error("Bedankmail na online betaling mislukt", error);
  }
}

const GIVE_UP_DAYS = 30;

/** Controleert betalingen die nog openstaan, voor als een melding van Mollie niet is aangekomen. */
export async function syncOpenPayments(filter: { organizationId?: string; invoiceId?: string } = {}) {
  await db
    .update(onlinePayment)
    .set({ status: "failed" })
    .where(and(eq(onlinePayment.status, "open"), lt(onlinePayment.createdAt, new Date(Date.now() - GIVE_UP_DAYS * 86_400_000))));
  const rows = await db
    .select({ id: onlinePayment.id })
    .from(onlinePayment)
    .where(
      and(
        eq(onlinePayment.status, "open"),
        filter.organizationId ? eq(onlinePayment.organizationId, filter.organizationId) : undefined,
        filter.invoiceId ? eq(onlinePayment.invoiceId, filter.invoiceId) : undefined,
      ),
    )
    .orderBy(desc(onlinePayment.createdAt))
    .limit(200);
  for (const { id } of rows) {
    try {
      await syncOnlinePayment(id);
    } catch (error) {
      if (!(error instanceof PaymentError)) throw error;
    }
  }
}

/** Hoe de laatste poging is afgelopen, voor de klant die terugkomt van Mollie. */
export async function getLastAttempt(organizationId: string, invoiceId: string) {
  const [row] = await db
    .select({ status: onlinePayment.status, amount: onlinePayment.amount, on: onlinePayment.updatedAt })
    .from(onlinePayment)
    .where(and(eq(onlinePayment.organizationId, organizationId), eq(onlinePayment.invoiceId, invoiceId)))
    .orderBy(desc(onlinePayment.createdAt))
    .limit(1);
  return row ?? null;
}

