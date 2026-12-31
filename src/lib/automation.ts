import "server-only";

import { and, asc, between, eq, isNull, notExists, or, sql } from "drizzle-orm";

import { db } from "@/db";
import { customer, invoice, mailMessage, notification, organization, organizationRestriction, quote, reminderSettings } from "@/db/schema";
import { addDays, currentHour, today } from "@/lib/dates";
import { remindDeletions } from "@/lib/deletions";
import { checkInactivity } from "@/lib/inactivity";
import { cleanTraces } from "@/lib/clean-up";
import { getDue, toDueFields } from "@/lib/invoice";
import { runSubscriptions } from "@/lib/billing/subscriptions";
import { getMailAccount, getPlatformSettings } from "@/lib/mail/account";
import { composeDocument, deliverDocument, getRecipient, loadDocument, type MailPurpose } from "@/lib/mail/documents";
import { type DocumentKind, getMailedOn } from "@/lib/mail/log";
import { getPayLink, syncOpenPayments } from "@/lib/online-payments";
import { cleanSubscribers } from "@/lib/newsletter";
import { getReminders, getReminderSettings } from "@/lib/reminder-store";
import { getNextStep, reminderLabels, type ReminderSettings, suggestCosts } from "@/lib/reminders";

/** Verstuurt herinneringen die aan de beurt zijn, voor bedrijven die dat hebben aangezet. Draait vanuit instrumentation.ts. */

const SENDER = { id: null, name: "Automatisch" };
/** Per bedrijf per ronde. Wat overblijft gaat in de volgende ronde. */
const MAX_PER_ROUND = 50;
type Organization = { id: string; name: string };

/** Documenten waarbij het vandaag al misging. Die gaan morgen pas weer, zodat het logboek niet volloopt. */
async function getFailedToday(organizationId: string) {
  const rows = await db
    .select({ quoteId: mailMessage.quoteId, invoiceId: mailMessage.invoiceId })
    .from(mailMessage)
    .where(
      and(
        eq(mailMessage.organizationId, organizationId),
        eq(mailMessage.status, "failed"),
        eq(mailMessage.sentByName, SENDER.name),
        isNull(mailMessage.sentBy),
        eq(sql`(${mailMessage.sentAt} at time zone 'Europe/Amsterdam')::date`, today()),
      ),
    );
  return new Set(rows.map((row) => row.invoiceId ?? row.quoteId));
}

async function send(owner: Organization, kind: DocumentKind, id: string, label: string, purpose: MailPurpose, settings: ReminderSettings) {
  const document = await loadDocument(owner, kind, id, purpose);
  if (!document.ok) return false;
  const to = await getRecipient(owner.id, kind, document.customerId);
  let problem = "";
  if (to) {
    const { subject, text } = await composeDocument(owner.id, document);
    const payLink = kind === "invoice" ? await getPayLink(owner.id, id) : null;
    const result = await deliverDocument({ payLink, organization: owner, kind, id, document, purpose, to: [to], subject, message: text, sender: SENDER, automatic: settings });
    if (result.ok) return true;
    problem = result.message;
  } else {
    problem = `${document.values.klant} heeft geen e-mailadres.`;
  }
  await db
    .insert(notification)
    .values({
      organizationId: owner.id,
      kind: "reminder_failed",
      subjectKey: `${id}:${document.template}`,
      title: `${label} voor ${document.number} is niet verstuurd`,
      body: problem,
      href: `${kind === "quote" ? "/offertes" : "/facturen"}?bekijk=${id}`,
    })
    .onConflictDoNothing();
  return false;
}

async function remindInvoices(owner: Organization, settings: ReminderSettings) {
  const date = today();
  const [rows, reminders, mailedOn, failed] = await Promise.all([
    db
      .select({ invoice, kind: customer.kind })
      .from(invoice)
      .innerJoin(customer, and(eq(customer.id, invoice.customerId), eq(customer.organizationId, invoice.organizationId)))
      .where(and(eq(invoice.organizationId, owner.id), eq(invoice.status, "final"), isNull(invoice.settledOn), isNull(invoice.creditsInvoiceId), eq(customer.autoReminders, true)))
      .orderBy(asc(invoice.dueDate)),
    getReminders(db, owner.id),
    getMailedOn(owner.id, "invoice"),
    getFailedToday(owner.id),
  ]);
  const historyOf = Map.groupBy(reminders, (item) => item.invoiceId);
  let sent = 0;
  for (const { invoice: row, kind } of rows) {
    if (sent >= MAX_PER_ROUND) break;
    // Alleen als de klant de factuur via weFactly heeft gekregen, anders kan de herinnering het eerste bericht zijn.
    if (!mailedOn.has(row.id) || failed.has(row.id)) continue;
    const due = getDue(toDueFields(row), date);
    const history = historyOf.get(row.id) ?? [];
    const next = due && getNextStep(due, history, settings);
    if (!due || !next || next.from > date || next.step === "collection") continue;
    const costs = suggestCosts(kind, next.step, due, history, settings, date);
    if (await send(owner, "invoice", row.id, reminderLabels[next.step], { type: "reminder", step: next.step, costs }, settings)) sent += 1;
  }
}

async function remindQuotes(owner: Organization, settings: ReminderSettings) {
  const date = today();
  const [rows, mailedOn, failed] = await Promise.all([
    db
      .select({ id: quote.id, validUntil: quote.validUntil, remindedFor: quote.remindedFor })
      .from(quote)
      .innerJoin(customer, and(eq(customer.id, quote.customerId), eq(customer.organizationId, quote.organizationId)))
      .where(
        and(
          eq(quote.organizationId, owner.id),
          eq(quote.status, "sent"),
          eq(customer.autoReminders, true),
          between(quote.validUntil, date, addDays(date, settings.quoteDaysBefore)),
          notExists(db.select({ id: invoice.id }).from(invoice).where(and(eq(invoice.organizationId, quote.organizationId), eq(invoice.quoteId, quote.id)))),
        ),
      )
      .orderBy(asc(quote.validUntil))
      .limit(MAX_PER_ROUND * 4),
    getMailedOn(owner.id, "quote"),
    getFailedToday(owner.id),
  ]);
  for (const row of rows) {
    // Op de dag dat de offerte zelf is gemaild is een herinnering onzin.
    const mailed = mailedOn.get(row.id);
    if (row.remindedFor === row.validUntil || !mailed || mailed >= date || failed.has(row.id)) continue;
    const [claimed] = await db
      .update(quote)
      .set({ remindedFor: row.validUntil })
      .where(and(eq(quote.id, row.id), eq(quote.organizationId, owner.id), or(isNull(quote.remindedFor), sql`${quote.remindedFor} <> ${row.validUntil}`)))
      .returning({ id: quote.id });
    if (!claimed) continue;
    let isSent = false;
    try {
      isSent = await send(owner, "quote", row.id, "Herinnering", { type: "quoteReminder" }, settings);
    } finally {
      if (!isSent) await db.update(quote).set({ remindedFor: row.remindedFor }).where(eq(quote.id, row.id));
    }
  }
}

export async function runAutomation() {
  // Na het terugzetten van een back-up is niet zeker wat klanten al hebben gekregen. De beheerder zet dit weer aan.
  if ((await getPlatformSettings()).automationPausedAt) return;
  // Eerst de betalingen, zodat er geen herinnering gaat over een factuur die net is betaald.
  try {
    await syncOpenPayments();
  } catch (error) {
    console.error("Online betalingen controleren mislukt", error);
  }
  try {
    await runSubscriptions();
  } catch (error) {
    console.error("Betaalde pakketten controleren mislukt", error);
  }
  try {
    await remindDeletions();
  } catch (error) {
    console.error("Herinneringen aan het verwijderen van een bedrijf mislukt", error);
  }
  try {
    await checkInactivity();
  } catch (error) {
    console.error("Controleren op ongebruikte bedrijven mislukt", error);
  }
  try {
    await cleanSubscribers();
  } catch (error) {
    console.error("Opruimen van de nieuwsbrief mislukt", error);
  }
  try {
    await cleanTraces();
  } catch (error) {
    console.error("Opruimen van oude inloggegevens en cookiekeuzes mislukt", error);
  }
  const owners = await db
    .select({ id: organization.id, name: organization.name })
    .from(reminderSettings)
    .innerJoin(organization, eq(organization.id, reminderSettings.organizationId))
    // Een gepauzeerd of geblokkeerd bedrijf verstuurt niets.
    .leftJoin(organizationRestriction, and(eq(organizationRestriction.organizationId, organization.id), isNull(organizationRestriction.endedAt)))
    .where(and(isNull(organizationRestriction.id), or(eq(reminderSettings.automatic, true), eq(reminderSettings.quotesAutomatic, true))));
  for (const owner of owners) {
    try {
      const settings = await getReminderSettings(owner.id);
      if (currentHour() < settings.sendHour || !(await getMailAccount(owner.id))) continue;
      if (settings.automatic) await remindInvoices(owner, settings);
      if (settings.quotesAutomatic) await remindQuotes(owner, settings);
    } catch (error) {
      // Een probleem bij één bedrijf mag de andere niet ophouden.
      console.error("Automatische herinneringen mislukt", owner.id, error);
    }
  }
}
