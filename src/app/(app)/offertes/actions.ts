"use server";

import { revalidatePath } from "next/cache";
import { and, asc, eq, isNull, ne, or } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import { customer, invoice, invoiceLine, quote, quoteLine } from "@/db/schema";
import { refused } from "@/lib/access";
import { addDays, today } from "@/lib/dates";
import { copyLine, getCurrentParties, prepareLines, toLineValues, totalColumns } from "@/lib/document-data";
import { parseDocument } from "@/lib/document-lines";
import type { FormResult, SaveResult } from "@/lib/form-result";
import { quotaReached } from "@/lib/invoice-quota";
import { getInvoiceQuota } from "@/lib/plans";
import { requireOrganization } from "@/lib/session";
import { getSettings, takeNextNumber } from "@/lib/settings";

import { type QuoteCopy, quoteSchema, type QuoteState, quoteTransitions, type QuoteValues } from "./quote";

const isId = (value: unknown): value is string => z.uuid().safeParse(value).success;
const gone: Extract<FormResult, { ok: false }> = { ok: false, message: "Deze offerte bestaat niet meer." };
const ofQuote = (id: string, organizationId: string) => and(eq(quote.id, id), eq(quote.organizationId, organizationId));
/** Een gecrediteerde factuur telt niet mee: de offerte kan dan opnieuw worden gefactureerd. */
const activeInvoice = (quoteId: string, organizationId: string) =>
  and(eq(invoice.quoteId, quoteId), eq(invoice.organizationId, organizationId), or(isNull(invoice.settledBy), ne(invoice.settledBy, "credit")));

export async function saveQuote(id: string | null, values: QuoteValues): Promise<SaveResult> {
  const { organization } = await requireOrganization();
  if (organization.restriction) return refused(organization.restriction);
  const organizationId = organization.id;
  if (id !== null && !isId(id)) return gone;
  const parsed = parseDocument(quoteSchema, values);
  if (!parsed.ok) return parsed;
  const { lines, ...fields } = parsed.data;
  const prepared = await prepareLines(organizationId, fields.customerId, lines, parsed.amounts);
  if (!prepared.ok) return prepared;

  const row = { ...fields, ...totalColumns(parsed.totals) };
  const result = await db.transaction(async (tx): Promise<SaveResult> => {
    let quoteId = id;
    if (quoteId) {
      const [existing] = await tx.select({ status: quote.status }).from(quote).where(ofQuote(quoteId, organizationId)).for("update");
      if (!existing) return gone;
      if (existing.status !== "draft") return { ok: false, message: "Alleen een concept kan worden gewijzigd. Zet de offerte eerst terug naar concept." };
      await tx.update(quote).set(row).where(ofQuote(quoteId, organizationId));
      await tx.delete(quoteLine).where(and(eq(quoteLine.quoteId, quoteId), eq(quoteLine.organizationId, organizationId)));
    } else {
      const number = await takeNextNumber(tx, organizationId, "quote", async (candidate) => {
        const [taken] = await tx
          .select({ id: quote.id })
          .from(quote)
          .where(and(eq(quote.organizationId, organizationId), eq(quote.number, candidate)));
        return Boolean(taken);
      });
      const [created] = await tx.insert(quote).values({ ...row, organizationId, number }).returning({ id: quote.id });
      quoteId = created.id;
    }
    const savedId = quoteId;
    await tx.insert(quoteLine).values(prepared.rows.map((line) => ({ ...line, quoteId: savedId })));
    return { ok: true, id: savedId };
  });
  revalidatePath("/offertes");
  return result;
}

/** Geeft de inhoud voor een kopie. Er wordt nog niets opgeslagen. */
export async function getQuoteCopy(id: string): Promise<{ ok: true; copy: QuoteCopy } | Extract<FormResult, { ok: false }>> {
  const { organization } = await requireOrganization();
  if (organization.restriction) return refused(organization.restriction);
  if (!isId(id)) return gone;
  const [source] = await db.select().from(quote).where(ofQuote(id, organization.id));
  if (!source) return gone;
  const lines = await db
    .select()
    .from(quoteLine)
    .where(and(eq(quoteLine.quoteId, id), eq(quoteLine.organizationId, organization.id)))
    .orderBy(asc(quoteLine.position));
  return { ok: true, copy: { label: source.number, customerId: source.customerId, notes: source.notes, lines: lines.map(toLineValues) } };
}

export async function deleteQuote(id: string): Promise<FormResult> {
  const { organization } = await requireOrganization();
  if (organization.restriction) return refused(organization.restriction);
  if (!isId(id)) return gone;
  const result = await db.transaction(async (tx): Promise<FormResult> => {
    const [existing] = await tx.select({ status: quote.status }).from(quote).where(ofQuote(id, organization.id)).for("update");
    if (!existing) return gone;
    // Ook een gecrediteerde factuur blijft naar de offerte verwijzen.
    const invoices = await tx.$count(invoice, and(eq(invoice.quoteId, id), eq(invoice.organizationId, organization.id)));
    if (existing.status !== "draft" || invoices > 0) return { ok: false, message: "Alleen een concept zonder factuur kan worden verwijderd." };
    await tx.delete(quote).where(ofQuote(id, organization.id));
    return { ok: true };
  });
  revalidatePath("/offertes");
  return result;
}

/** Zet de offerte een stap verder of terug. Bij versturen worden de gegevens van bedrijf en klant vastgelegd. */
export async function setQuoteStatus(id: string, next: QuoteState): Promise<FormResult> {
  const { organization } = await requireOrganization();
  if (organization.restriction) return refused(organization.restriction);
  if (!isId(id)) return gone;
  const result = await db.transaction(async (tx): Promise<FormResult> => {
    const [existing] = await tx.select().from(quote).where(ofQuote(id, organization.id)).for("update");
    if (!existing) return gone;
    if (!quoteTransitions[existing.status].includes(next)) return { ok: false, message: "De status van deze offerte is intussen al gewijzigd." };
    if ((await tx.$count(invoice, activeInvoice(id, organization.id))) > 0) return { ok: false, message: "Van deze offerte is al een factuur gemaakt." };

    const parties = next === "draft" ? null : (existing.parties ?? (await getCurrentParties(tx, organization, existing.customerId)));
    await tx.update(quote).set({ status: next, parties }).where(ofQuote(id, organization.id));
    return { ok: true };
  });
  revalidatePath("/offertes");
  return result;
}

/** Maakt een conceptfactuur met dezelfde klant en regels. De offerte geldt daarmee als geaccepteerd. */
export async function createInvoiceFromQuote(id: string): Promise<FormResult> {
  const { organization } = await requireOrganization();
  if (organization.restriction) return refused(organization.restriction);
  const organizationId = organization.id;
  if (!isId(id)) return gone;
  const quota = await getInvoiceQuota(organizationId);
  if (quota?.isReached) return { ok: false, message: quotaReached(quota) };
  const settings = await getSettings(organization);

  const result = await db.transaction(async (tx): Promise<FormResult> => {
    const [source] = await tx.select().from(quote).where(ofQuote(id, organizationId)).for("update");
    if (!source) return gone;
    if (source.status !== "sent" && source.status !== "accepted") return { ok: false, message: "Alleen een verstuurde of geaccepteerde offerte kan een factuur worden." };
    if ((await tx.$count(invoice, activeInvoice(id, organizationId))) > 0) return { ok: false, message: "Van deze offerte is al een factuur gemaakt." };

    const [buyer] = await tx
      .select({ paymentTermDays: customer.paymentTermDays })
      .from(customer)
      .where(and(eq(customer.id, source.customerId), eq(customer.organizationId, organizationId)));
    const paymentTermDays = buyer.paymentTermDays ?? settings.paymentTermDays;
    const invoiceDate = today();
    const [created] = await tx
      .insert(invoice)
      .values({
        organizationId,
        customerId: source.customerId,
        quoteId: source.id,
        invoiceDate,
        paymentTermDays,
        dueDate: addDays(invoiceDate, paymentTermDays),
        reference: source.reference,
        totalExcl: source.totalExcl,
        totalVat: source.totalVat,
        totalIncl: source.totalIncl,
      })
      .returning({ id: invoice.id });
    const lines = await tx
      .select()
      .from(quoteLine)
      .where(and(eq(quoteLine.quoteId, id), eq(quoteLine.organizationId, organizationId)));
    await tx.insert(invoiceLine).values(lines.map((line) => ({ ...copyLine(line), organizationId, invoiceId: created.id })));
    await tx.update(quote).set({ status: "accepted" }).where(ofQuote(id, organizationId));
    return { ok: true };
  });
  revalidatePath("/offertes");
  revalidatePath("/facturen");
  return result;
}
