"use server";

import { revalidatePath } from "next/cache";
import { and, asc, eq, or } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import { invoice, invoiceLine, invoicePayment, invoiceReminder, onlinePayment } from "@/db/schema";
import { paused } from "@/lib/access";
import { addDays, today } from "@/lib/dates";
import { copyLine, getCurrentParties, prepareLines, toLineValues, totalColumns } from "@/lib/document-data";
import { parseDocument } from "@/lib/document-lines";
import { fieldErrors, type FormResult, type SaveResult } from "@/lib/form-result";
import { calculateTotals, type InvoiceParties, toAmountLine } from "@/lib/invoice";
import { quotaReached } from "@/lib/invoice-quota";
import { isRealPayment, toCents, toEuros, updateSettlement } from "@/lib/payments";
import { claimInvoiceQuota } from "@/lib/plans";
import { formatEuro } from "@/lib/price";
import { claimReminder, getOpenCosts } from "@/lib/reminder-store";
import { type ReminderStep, reminderSteps } from "@/lib/reminders";
import { requireOrganization } from "@/lib/session";
import { takeNextNumber } from "@/lib/settings";

import { type InvoiceCopy, invoiceSchema, type InvoiceValues, paymentSchema } from "./invoice";

const isId = (value: unknown): value is string => z.uuid().safeParse(value).success;
const gone: Extract<FormResult, { ok: false }> = { ok: false, message: "Deze factuur bestaat niet meer." };
const locked: Extract<FormResult, { ok: false }> = { ok: false, message: "Deze factuur is al definitief en kan niet meer wijzigen." };
const ofInvoice = (id: string, organizationId: string) => and(eq(invoice.id, id), eq(invoice.organizationId, organizationId));

const noDeposit = { depositPercent: null, depositTermDays: null, depositDueDate: null, depositAmount: null };

/** De aanbetaling in hele centen. Zonder percentage of zonder te betalen bedrag is er geen. */
function depositColumns(fields: { invoiceDate: string; depositPercent: number | null; depositTermDays: number | null }, totalIncl: number) {
  const { invoiceDate, depositPercent, depositTermDays } = fields;
  const amount = Math.round((totalIncl * (depositPercent ?? 0)) / 100);
  if (depositPercent === null || depositTermDays === null || amount <= 0) return noDeposit;
  return { depositPercent, depositTermDays, depositDueDate: addDays(invoiceDate, depositTermDays), depositAmount: toEuros(amount) };
}

export async function saveInvoice(id: string | null, values: InvoiceValues): Promise<SaveResult> {
  const { organization } = await requireOrganization();
  if (organization.restriction) return paused;
  const organizationId = organization.id;
  if (id !== null && !isId(id)) return gone;

  const parsed = parseDocument(invoiceSchema, values);
  if (!parsed.ok) return parsed;
  const { lines, ...fields } = parsed.data;
  const prepared = await prepareLines(organizationId, fields.customerId, lines, parsed.amounts);
  if (!prepared.ok) return prepared;

  const row = { ...fields, ...totalColumns(parsed.totals), dueDate: addDays(fields.invoiceDate, fields.paymentTermDays), ...depositColumns(fields, parsed.totals.incl) };
  const result = await db.transaction(async (tx): Promise<SaveResult> => {
    let invoiceId = id;
    if (invoiceId) {
      const where = ofInvoice(invoiceId, organizationId);
      const [existing] = await tx.select().from(invoice).where(where).for("update");
      if (!existing) return gone;
      if (existing.status !== "draft") return locked;
      // Een creditfactuur blijft bij de klant van de oorspronkelijke factuur.
      await tx.update(invoice).set({ ...row, ...(existing.creditsInvoiceId ? { customerId: existing.customerId, ...noDeposit } : {}) }).where(where);
      await tx.delete(invoiceLine).where(and(eq(invoiceLine.invoiceId, invoiceId), eq(invoiceLine.organizationId, organizationId)));
    } else {
      const [created] = await tx.insert(invoice).values({ ...row, organizationId }).returning({ id: invoice.id });
      invoiceId = created.id;
    }
    const savedId = invoiceId;
    await tx.insert(invoiceLine).values(prepared.rows.map((line) => ({ ...line, invoiceId: savedId })));
    return { ok: true, id: savedId };
  });
  revalidatePath("/facturen");
  return result;
}

/** Geeft de inhoud voor een kopie. Er wordt nog niets opgeslagen. */
export async function getInvoiceCopy(id: string): Promise<{ ok: true; copy: InvoiceCopy } | Extract<FormResult, { ok: false }>> {
  const { organization } = await requireOrganization();
  if (organization.restriction) return paused;
  if (!isId(id)) return gone;
  const [source] = await db.select().from(invoice).where(ofInvoice(id, organization.id));
  if (!source) return gone;
  if (source.creditsInvoiceId) return { ok: false, message: "Een creditfactuur kan niet worden gedupliceerd." };
  const lines = await db
    .select()
    .from(invoiceLine)
    .where(and(eq(invoiceLine.invoiceId, id), eq(invoiceLine.organizationId, organization.id)))
    .orderBy(asc(invoiceLine.position));
  return {
    ok: true,
    copy: {
      label: source.number ?? "een concept",
      customerId: source.customerId,
      paymentTermDays: source.paymentTermDays,
      depositPercent: source.depositPercent,
      depositTermDays: source.depositTermDays,
      notes: source.notes,
      lines: lines.map(toLineValues),
    },
  };
}

export async function deleteInvoice(id: string): Promise<FormResult> {
  const { organization } = await requireOrganization();
  if (organization.restriction) return paused;
  if (!isId(id)) return gone;
  const deleted = await db
    .delete(invoice)
    .where(and(ofInvoice(id, organization.id), eq(invoice.status, "draft")))
    .returning({ id: invoice.id });
  revalidatePath("/facturen");
  return deleted.length > 0 ? { ok: true } : { ok: false, message: "Alleen een concept kan worden verwijderd." };
}

/** Wat er wettelijk of voor de betaling nog ontbreekt. */
function missingDetails({ company, customer: buyer }: InvoiceParties): string | null {
  const list = (items: [string, string][]) => items.filter(([value]) => !value).map(([, label]) => label);
  const ofCompany = list([
    [company.street, "straat"],
    [company.zipCode, "postcode"],
    [company.city, "plaats"],
    [company.country === "NL" ? company.cocNumber : "-", "KVK-nummer"],
    [company.vatNumber, "btw-nummer"],
    [company.iban, "IBAN"],
  ]);
  if (ofCompany.length > 0) return `Vul eerst je bedrijfsgegevens aan bij Instellingen > Bedrijf: ${ofCompany.join(", ")}.`;
  const ofCustomer = list([
    [buyer.street, "straat"],
    [buyer.zipCode, "postcode"],
    [buyer.city, "plaats"],
  ]);
  if (ofCustomer.length > 0) return `Vul eerst het adres van ${buyer.name} aan bij Klanten: ${ofCustomer.join(", ")}.`;
  return null;
}

/** Geeft de factuur een nummer en legt alle gegevens vast. Dit kan niet ongedaan worden gemaakt. */
export async function finalizeInvoice(id: string): Promise<FormResult> {
  const { organization } = await requireOrganization();
  if (organization.restriction) return paused;
  const organizationId = organization.id;
  if (!isId(id)) return gone;

  const result = await db.transaction(async (tx): Promise<FormResult> => {
    const [draft] = await tx.select().from(invoice).where(ofInvoice(id, organizationId)).for("update");
    if (!draft) return gone;
    if (draft.status !== "draft") return locked;
    if (!draft.creditsInvoiceId) {
      const quota = await claimInvoiceQuota(tx, organizationId);
      if (quota?.isReached) return { ok: false, message: quotaReached(quota) };
    }

    const parties = await getCurrentParties(tx, organization, draft.customerId);
    const missing = missingDetails(parties);
    if (missing) return { ok: false, message: missing };

    const lines = await tx
      .select()
      .from(invoiceLine)
      .where(and(eq(invoiceLine.invoiceId, id), eq(invoiceLine.organizationId, organizationId)));
    const totals = calculateTotals(lines.map(toAmountLine));

    if (draft.creditsInvoiceId) {
      const originalId = draft.creditsInvoiceId;
      const [original] = await tx.select().from(invoice).where(ofInvoice(originalId, organizationId)).for("update");
      const credits = await tx
        .select({ totalIncl: invoice.totalIncl })
        .from(invoice)
        .where(and(eq(invoice.organizationId, organizationId), eq(invoice.creditsInvoiceId, originalId), eq(invoice.status, "final")));
      if (totals.incl >= 0) return { ok: false, message: "Een creditfactuur moet een negatief totaal hebben. Zet een min voor het aantal." };
      const remaining = credits.reduce((sum, item) => sum + Math.round(Number(item.totalIncl) * 100), Math.round(Number(original.totalIncl) * 100) + totals.incl);
      if (remaining < 0) return { ok: false, message: `Je crediteert meer dan er nog open is van factuur ${original.number}.` };
    }

    const number = await takeNextNumber(tx, organizationId, "invoice", async (candidate) => {
      const [taken] = await tx
        .select({ id: invoice.id })
        .from(invoice)
        .where(and(eq(invoice.organizationId, organizationId), eq(invoice.number, candidate)));
      return Boolean(taken);
    });
    await tx.update(invoice).set({ status: "final", number, finalizedOn: today(), parties, ...totalColumns(totals), ...depositColumns(draft, totals.incl) }).where(ofInvoice(id, organizationId));
    await updateSettlement(tx, organizationId, id);
    return { ok: true };
  });
  revalidatePath("/facturen");
  return result;
}

/** Legt een hele of gedeeltelijke betaling vast. Bij een creditfactuur is dat een terugbetaling. */
export async function addPayment(id: string, values: Record<string, FormDataEntryValue>): Promise<{ ok: true; isSettled: boolean } | Extract<FormResult, { ok: false }>> {
  const { organization, user } = await requireOrganization();
  if (organization.restriction) return paused;
  const organizationId = organization.id;
  if (!isId(id)) return gone;
  const parsed = paymentSchema.safeParse(values);
  if (!parsed.success) return { ok: false, errors: fieldErrors(parsed.error) };
  const { amount, paidOn, method } = parsed.data;
  if (paidOn > today()) return { ok: false, errors: { paidOn: "Deze datum ligt in de toekomst." } };

  const result = await db.transaction(async (tx): Promise<Awaited<ReturnType<typeof addPayment>>> => {
    const [found] = await tx.select().from(invoice).where(ofInvoice(id, organizationId)).for("update");
    if (!found) return gone;
    if (found.status !== "final" || found.settledOn) return { ok: false, message: "Deze factuur staat niet meer open." };
    const open = toCents(found.totalIncl) - toCents(found.paidTotal);
    const openCosts = open > 0 ? toCents(await getOpenCosts(tx, organizationId, id)) : 0;
    // Eerst de factuur zelf, wat daarboven komt is voor de aanmaningskosten.
    const onInvoice = Math.min(amount, Math.abs(open));
    const onCosts = amount - onInvoice;
    if (onCosts > openCosts) {
      const most = formatEuro((Math.abs(open) + openCosts) / 100);
      return { ok: false, errors: { amount: `Er staat nog ${most} open. Is er te veel betaald? Vul dan ${most} in en betaal de rest terug.` } };
    }
    await tx.insert(invoicePayment).values({
      organizationId,
      invoiceId: id,
      amount: toEuros(open < 0 ? -onInvoice : onInvoice),
      costs: toEuros(onCosts),
      paidOn,
      method,
      createdByName: user.name,
    });
    await updateSettlement(tx, organizationId, id);
    return { ok: true, isSettled: onInvoice === Math.abs(open) };
  });
  revalidatePath("/facturen");
  return result;
}

export async function removePayment(invoiceId: string, paymentId: string): Promise<FormResult> {
  const { organization } = await requireOrganization();
  if (organization.restriction) return paused;
  if (!isId(invoiceId) || !isId(paymentId)) return gone;
  const isRemoved = await db.transaction(async (tx) => {
    const [found] = await tx.select({ id: invoice.id }).from(invoice).where(ofInvoice(invoiceId, organization.id)).for("update");
    if (!found) return false;
    const live = await tx.$count(onlinePayment, and(eq(onlinePayment.paymentId, paymentId), eq(onlinePayment.organizationId, organization.id), eq(onlinePayment.isTest, false)));
    if (live > 0) return false;
    const removed = await tx
      .delete(invoicePayment)
      .where(and(eq(invoicePayment.id, paymentId), eq(invoicePayment.invoiceId, invoiceId), eq(invoicePayment.organizationId, organization.id), isRealPayment))
      .returning({ id: invoicePayment.id });
    await updateSettlement(tx, organization.id, invoiceId);
    return removed.length > 0;
  });
  revalidatePath("/facturen");
  return isRemoved ? { ok: true } : { ok: false, message: "Deze betaling kan niet ongedaan worden gemaakt. Een online betaling betaal je terug bij Mollie." };
}

const recordSchema = z.object({ step: z.enum(reminderSteps), costs: z.number().min(0).max(100_000) });

/** Legt een herinnering vast die buiten weFactly om is gegaan, zoals een brief per post. */
export async function recordReminder(id: string, step: ReminderStep, costs: number): Promise<FormResult> {
  const { organization, user } = await requireOrganization();
  if (organization.restriction) return paused;
  if (!isId(id) || !recordSchema.safeParse({ step, costs }).success) return gone;
  const claim = await claimReminder({ organizationId: organization.id, invoiceId: id, step, costs, channel: "other", createdByName: user.name });
  revalidatePath("/facturen");
  return claim.ok ? { ok: true } : claim;
}

/** Wat gemaild is blijft staan. Een handmatige regel of een overdracht aan incasso kun je terugdraaien. */
export async function removeReminder(invoiceId: string, reminderId: string): Promise<FormResult> {
  const { organization } = await requireOrganization();
  if (organization.restriction) return paused;
  if (!isId(invoiceId) || !isId(reminderId)) return gone;
  const removed = await db
    .delete(invoiceReminder)
    .where(
      and(
        eq(invoiceReminder.id, reminderId),
        eq(invoiceReminder.invoiceId, invoiceId),
        eq(invoiceReminder.organizationId, organization.id),
        eq(invoiceReminder.state, "done"),
        or(eq(invoiceReminder.channel, "other"), eq(invoiceReminder.step, "collection")),
      ),
    )
    .returning({ id: invoiceReminder.id });
  revalidatePath("/facturen");
  return removed.length > 0 ? { ok: true } : { ok: false, message: "Deze regel kan niet worden verwijderd." };
}

/** Maakt een concept-creditfactuur met dezelfde regels, maar met negatieve aantallen. */
export async function createCreditInvoice(id: string): Promise<FormResult> {
  const { organization } = await requireOrganization();
  if (organization.restriction) return paused;
  const organizationId = organization.id;
  if (!isId(id)) return gone;

  const result = await db.transaction(async (tx): Promise<FormResult> => {
    const [original] = await tx.select().from(invoice).where(ofInvoice(id, organizationId)).for("update");
    if (!original) return gone;
    if (original.status !== "final" || original.creditsInvoiceId || original.settledBy === "credit") {
      return { ok: false, message: "Deze factuur kan niet worden gecrediteerd." };
    }
    const [draft] = await tx
      .select({ id: invoice.id })
      .from(invoice)
      .where(and(eq(invoice.organizationId, organizationId), eq(invoice.creditsInvoiceId, id), eq(invoice.status, "draft")));
    if (draft) return { ok: false, message: "Er staat al een concept-creditfactuur klaar voor deze factuur." };

    const lines = await tx
      .select()
      .from(invoiceLine)
      .where(and(eq(invoiceLine.invoiceId, id), eq(invoiceLine.organizationId, organizationId)));
    const creditLines = lines.map((line) => ({ ...line, quantity: (-Number(line.quantity)).toFixed(2) }));
    const invoiceDate = today();
    const [credit] = await tx
      .insert(invoice)
      .values({
        organizationId,
        customerId: original.customerId,
        creditsInvoiceId: original.id,
        invoiceDate,
        paymentTermDays: original.paymentTermDays,
        dueDate: addDays(invoiceDate, original.paymentTermDays),
        reference: original.reference,
        ...totalColumns(calculateTotals(creditLines.map(toAmountLine))),
      })
      .returning({ id: invoice.id });
    await tx.insert(invoiceLine).values(creditLines.map((line) => ({ ...copyLine(line), organizationId, invoiceId: credit.id })));
    return { ok: true };
  });
  revalidatePath("/facturen");
  return result;
}
