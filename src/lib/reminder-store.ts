import "server-only";

import { and, desc, eq, lt, sql } from "drizzle-orm";

import { db } from "@/db";
import { customer, invoice, invoicePayment, invoiceReminder, reminderSettings } from "@/db/schema";
import { today } from "@/lib/dates";
import { type Due, getDue, roundEuros, toDueFields } from "@/lib/invoice";
import { type CustomerKind, defaultReminderSettings, getNextStep, maxCosts, type ReminderSettings, type ReminderStep, type SentReminder } from "@/lib/reminders";

type Reader = Pick<typeof db, "select">;

export async function getReminderSettings(organizationId: string): Promise<ReminderSettings> {
  const [row] = await db.select().from(reminderSettings).where(eq(reminderSettings.organizationId, organizationId));
  if (!row) return defaultReminderSettings;
  const { automatic, sendHour, reminder1Days, reminder2Days, notice1Days, notice2Days, reminder2Costs, notice1Costs, notice2Costs, quotesAutomatic, quoteDaysBefore } = row;
  return { automatic, sendHour, reminder1Days, reminder2Days, notice1Days, notice2Days, reminder2Costs, notice1Costs, notice2Costs, quotesAutomatic, quoteDaysBefore };
}

const ofInvoice = (organizationId: string, invoiceId?: string) =>
  and(eq(invoiceReminder.organizationId, organizationId), invoiceId ? eq(invoiceReminder.invoiceId, invoiceId) : undefined);

/** Verstuurde herinneringen en aanmaningen, de nieuwste eerst. */
export async function getReminders(reader: Reader, organizationId: string, invoiceId?: string) {
  const rows = await reader
    .select()
    .from(invoiceReminder)
    .where(and(ofInvoice(organizationId, invoiceId), eq(invoiceReminder.state, "done")))
    .orderBy(desc(invoiceReminder.createdAt));
  return rows.map(({ id, invoiceId: ofId, term, step, sentOn, channel, costs, isAutomatic, createdByName }) => ({ id, invoiceId: ofId, term, step, sentOn, channel, costs: Number(costs), isAutomatic, createdByName }));
}

/** Aanmaningskosten die in rekening zijn gebracht en nog niet zijn betaald. */
export async function getOpenCosts(reader: Reader, organizationId: string, invoiceId: string) {
  const [[charged], [paid]] = await Promise.all([
    reader
      .select({ total: sql<string>`coalesce(sum(${invoiceReminder.costs}), 0)` })
      .from(invoiceReminder)
      .where(and(ofInvoice(organizationId, invoiceId), eq(invoiceReminder.state, "done"))),
    reader
      .select({ total: sql<string>`coalesce(sum(${invoicePayment.costs}), 0)` })
      .from(invoicePayment)
      .where(and(eq(invoicePayment.organizationId, organizationId), eq(invoicePayment.invoiceId, invoiceId))),
  ]);
  return Math.max(0, roundEuros(Number(charged.total) - Number(paid.total)));
}

/** Alles om te bepalen wat er nu met een factuur moet gebeuren. */
export async function getReminderState(reader: Reader, organizationId: string, invoiceId: string) {
  const [found] = await reader
    .select({ invoice, kind: customer.kind })
    .from(invoice)
    .innerJoin(customer, and(eq(customer.id, invoice.customerId), eq(customer.organizationId, invoice.organizationId)))
    .where(and(eq(invoice.organizationId, organizationId), eq(invoice.id, invoiceId)));
  if (!found) return null;
  const history: SentReminder[] = await getReminders(reader, organizationId, invoiceId);
  return { due: getDue(toDueFields(found.invoice), today()), kind: found.kind as CustomerKind, history };
}

export type ReminderRequest = {
  organizationId: string;
  invoiceId: string;
  step: ReminderStep;
  costs: number;
  channel: "mail" | "other";
  createdByName: string;
  /** Alleen als deze stap nu ook echt aan de beurt is. */
  automatic?: ReminderSettings;
};
export type Claim = { ok: true; id: string; due: Due } | { ok: false; message: string };

const STALE_MINUTES = 15;

/** Waarom kosten bij deze stap niet mogen, of null als het goed is. */
export function checkCosts(kind: CustomerKind, step: ReminderStep, due: Due, history: SentReminder[], costs: number) {
  const max = maxCosts(kind, step, due, history, today());
  if (max === null || costs <= max) return null;
  if (max > 0) return `Bij een particulier is dit bedrag wettelijk hoogstens € ${max.toFixed(2).replace(".", ",")}.`;
  return step === "collection"
    ? "Incassokosten mogen bij een particulier pas 14 dagen nadat de laatste aanmaning per mail is verstuurd."
    : "Een particulier betaalt geen herinnerings- of aanmaningskosten.";
}

/**
 * Reserveert een herinnering voordat de mail de deur uitgaat. De factuur wordt daarbij vergrendeld en opnieuw gecontroleerd,
 * zodat er nooit twee tegelijk gaan en er geen aanmaning gaat over iets dat net is betaald.
 */
export async function claimReminder({ organizationId, invoiceId, step, costs, channel, createdByName, automatic }: ReminderRequest): Promise<Claim> {
  return db.transaction(async (tx): Promise<Claim> => {
    await tx.select({ id: invoice.id }).from(invoice).where(and(eq(invoice.organizationId, organizationId), eq(invoice.id, invoiceId))).for("update");
    const state = await getReminderState(tx, organizationId, invoiceId);
    if (!state) return { ok: false, message: "Deze factuur bestaat niet meer." };
    const { due, history, kind } = state;
    if (!due) return { ok: false, message: "Van deze factuur is op dit moment niets te laat." };
    if (automatic) {
      const next = getNextStep(due, history, automatic);
      if (next?.step !== step || next.from > today()) return { ok: false, message: "Deze herinnering is niet meer aan de beurt." };
    }
    const problem = checkCosts(kind, step, due, history, costs);
    if (problem) return { ok: false, message: problem };

    // Is de server tijdens het versturen gestopt, dan blijft een reservering anders voor altijd staan.
    await tx
      .delete(invoiceReminder)
      .where(and(ofInvoice(organizationId, invoiceId), eq(invoiceReminder.state, "sending"), lt(invoiceReminder.createdAt, new Date(Date.now() - STALE_MINUTES * 60_000))));
    const [created] = await tx
      .insert(invoiceReminder)
      .values({
        organizationId,
        invoiceId,
        term: due.term,
        step,
        channel,
        state: channel === "mail" ? "sending" : "done",
        amount: due.amount.toFixed(2),
        costs: costs.toFixed(2),
        isAutomatic: Boolean(automatic),
        sentOn: today(),
        createdByName,
      })
      .onConflictDoNothing()
      .returning({ id: invoiceReminder.id });
    return created ? { ok: true, id: created.id, due } : { ok: false, message: "Er wordt op dit moment al een herinnering voor deze factuur verstuurd." };
  });
}

export async function finishReminder(id: string, isSent: boolean) {
  if (isSent) await db.update(invoiceReminder).set({ state: "done" }).where(eq(invoiceReminder.id, id));
  else await db.delete(invoiceReminder).where(eq(invoiceReminder.id, id));
}
