"use server";

import { revalidatePath } from "next/cache";
import { and, asc, eq, isNull, or } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import { invoice, invoiceLine } from "@/db/schema";
import { addDays, today } from "@/lib/dates";
import { copyLine, getCurrentParties, prepareLines, toLineValues, totalColumns } from "@/lib/document-data";
import { parseDocument } from "@/lib/document-lines";
import type { FormResult, SaveResult } from "@/lib/form-result";
import { calculateTotals, type InvoiceParties, toAmountLine } from "@/lib/invoice";
import { requireOrganization } from "@/lib/session";
import { takeNextNumber } from "@/lib/settings";

import { type InvoiceCopy, invoiceSchema, type InvoiceValues } from "./invoice";

const isId = (value: unknown): value is string => z.uuid().safeParse(value).success;
const gone: Extract<FormResult, { ok: false }> = { ok: false, message: "Deze factuur bestaat niet meer." };
const locked: Extract<FormResult, { ok: false }> = { ok: false, message: "Deze factuur is al definitief en kan niet meer wijzigen." };
const ofInvoice = (id: string, organizationId: string) => and(eq(invoice.id, id), eq(invoice.organizationId, organizationId));

export async function saveInvoice(id: string | null, values: InvoiceValues): Promise<SaveResult> {
  const { organization } = await requireOrganization();
  const organizationId = organization.id;
  if (id !== null && !isId(id)) return gone;

  const parsed = parseDocument(invoiceSchema, values);
  if (!parsed.ok) return parsed;
  const { lines, ...fields } = parsed.data;
  const prepared = await prepareLines(organizationId, fields.customerId, lines, parsed.amounts);
  if (!prepared.ok) return prepared;

  const row = { ...fields, ...totalColumns(parsed.totals), dueDate: addDays(fields.invoiceDate, fields.paymentTermDays) };
  const result = await db.transaction(async (tx): Promise<SaveResult> => {
    let invoiceId = id;
    if (invoiceId) {
      const where = ofInvoice(invoiceId, organizationId);
      const [existing] = await tx.select().from(invoice).where(where).for("update");
      if (!existing) return gone;
      if (existing.status !== "draft") return locked;
      // Een creditfactuur blijft bij de klant van de oorspronkelijke factuur.
      await tx.update(invoice).set({ ...row, ...(existing.creditsInvoiceId ? { customerId: existing.customerId } : {}) }).where(where);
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
      notes: source.notes,
      lines: lines.map(toLineValues),
    },
  };
}

export async function deleteInvoice(id: string): Promise<FormResult> {
  const { organization } = await requireOrganization();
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
  const organizationId = organization.id;
  if (!isId(id)) return gone;

  const result = await db.transaction(async (tx): Promise<FormResult> => {
    const [draft] = await tx.select().from(invoice).where(ofInvoice(id, organizationId)).for("update");
    if (!draft) return gone;
    if (draft.status !== "draft") return locked;

    const parties = await getCurrentParties(tx, organization, draft.customerId);
    const missing = missingDetails(parties);
    if (missing) return { ok: false, message: missing };

    const lines = await tx
      .select()
      .from(invoiceLine)
      .where(and(eq(invoiceLine.invoiceId, id), eq(invoiceLine.organizationId, organizationId)));
    const totals = calculateTotals(lines.map(toAmountLine));

    let settlement: { settledOn: string; settledBy: "credit" } | null = null;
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
      if (remaining === 0 && !original.settledOn) {
        settlement = { settledOn: today(), settledBy: "credit" };
        await tx
          .update(invoice)
          .set(settlement)
          .where(
            and(
              eq(invoice.organizationId, organizationId),
              eq(invoice.status, "final"),
              isNull(invoice.settledOn),
              or(eq(invoice.id, originalId), eq(invoice.creditsInvoiceId, originalId)),
            ),
          );
      }
    }

    const number = await takeNextNumber(tx, organizationId, "invoice", async (candidate) => {
      const [taken] = await tx
        .select({ id: invoice.id })
        .from(invoice)
        .where(and(eq(invoice.organizationId, organizationId), eq(invoice.number, candidate)));
      return Boolean(taken);
    });
    await tx.update(invoice).set({ status: "final", number, parties, ...totalColumns(totals), ...settlement }).where(ofInvoice(id, organizationId));
    return { ok: true };
  });
  revalidatePath("/facturen");
  return result;
}

/** Legt een betaling vast, of maakt die ongedaan als de datum null is. */
export async function setInvoicePaid(id: string, paidOn: string | null): Promise<FormResult> {
  const { organization } = await requireOrganization();
  if (!isId(id)) return gone;
  if (paidOn !== null && !z.iso.date().safeParse(paidOn).success) return { ok: false, errors: { paidOn: "Vul een datum in." } };
  if (paidOn !== null && paidOn > today()) return { ok: false, errors: { paidOn: "Deze datum ligt in de toekomst." } };

  const updated = await db
    .update(invoice)
    .set(paidOn ? { settledOn: paidOn, settledBy: "payment" } : { settledOn: null, settledBy: null })
    .where(and(ofInvoice(id, organization.id), eq(invoice.status, "final"), paidOn ? isNull(invoice.settledOn) : eq(invoice.settledBy, "payment")))
    .returning({ id: invoice.id });
  revalidatePath("/facturen");
  return updated.length > 0 ? { ok: true } : { ok: false, message: "De betaling van deze factuur is intussen al gewijzigd." };
}

/** Maakt een concept-creditfactuur met dezelfde regels, maar met negatieve aantallen. */
export async function createCreditInvoice(id: string): Promise<FormResult> {
  const { organization } = await requireOrganization();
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
