"use server";

import { revalidatePath } from "next/cache";
import { and, eq, inArray, isNull, or } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import { customer, invoice, invoiceLine, product } from "@/db/schema";
import { addDays, today } from "@/lib/dates";
import { fieldErrors, type FormResult } from "@/lib/form-result";
import { calculateTotals, type InvoiceParties, toAmountLine } from "@/lib/invoice";
import { getCurrentParties } from "@/lib/invoice-data";
import { requireOrganization } from "@/lib/session";
import { takeNextNumber } from "@/lib/settings";

import { checkAmounts, invoiceSchema, type InvoiceValues } from "./invoice";

const isId = (value: unknown): value is string => z.uuid().safeParse(value).success;
const gone: FormResult = { ok: false, message: "Deze factuur bestaat niet meer." };
const locked: FormResult = { ok: false, message: "Deze factuur is al definitief en kan niet meer wijzigen." };
const ofInvoice = (id: string, organizationId: string) => and(eq(invoice.id, id), eq(invoice.organizationId, organizationId));
const euros = (cents: number) => (cents / 100).toFixed(2);
const totalColumns = (totals: { excl: number; vat: number; incl: number }) => ({
  totalExcl: euros(totals.excl),
  totalVat: euros(totals.vat),
  totalIncl: euros(totals.incl),
});

export async function saveInvoice(id: string | null, values: InvoiceValues): Promise<FormResult> {
  const { organization } = await requireOrganization();
  const organizationId = organization.id;
  if (id !== null && !isId(id)) return gone;

  const parsed = invoiceSchema.safeParse(values);
  const errors = parsed.success ? {} : fieldErrors(parsed.error);
  // Is de opbouw van de regels zelf ongeldig, dan valt er niets te rekenen.
  const { errors: amountErrors, amounts, totals } = checkAmounts(parsed.success ? values.lines : []);
  if (!parsed.success) {
    try {
      Object.assign(errors, checkAmounts(values.lines).errors);
    } catch {
      return { ok: false, message: "De regels konden niet worden gelezen." };
    }
    return { ok: false, errors };
  }
  if (Object.keys(amountErrors).length > 0) return { ok: false, errors: amountErrors };
  const { lines, ...fields } = parsed.data;

  const productIds = lines.flatMap((line) => line.productId ?? []);
  const [[buyer], products] = await Promise.all([
    db.select({ id: customer.id }).from(customer).where(and(eq(customer.id, fields.customerId), eq(customer.organizationId, organizationId))),
    productIds.length > 0
      ? db
          .select({ id: product.id, maxQuantity: product.maxQuantity })
          .from(product)
          .where(and(inArray(product.id, productIds), eq(product.organizationId, organizationId)))
      : [],
  ]);
  if (!buyer) return { ok: false, errors: { customerId: "Deze klant bestaat niet meer." } };

  const maxByProduct = new Map(products.map((item) => [item.id, item.maxQuantity]));
  const maxErrors: Record<string, string> = {};
  lines.forEach((line, index) => {
    const max = line.productId ? maxByProduct.get(line.productId) : null;
    if (max && Math.abs(amounts[index].quantity) > max * 100) maxErrors[`lines.${index}.quantity`] = `Maximaal ${max} voor dit product.`;
  });
  if (Object.keys(maxErrors).length > 0) return { ok: false, errors: maxErrors };

  const row = { ...fields, ...totalColumns(totals), dueDate: addDays(fields.invoiceDate, fields.paymentTermDays) };
  const result = await db.transaction(async (tx): Promise<FormResult> => {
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
    await tx.insert(invoiceLine).values(
      lines.map((line, position) => ({
        organizationId,
        invoiceId: savedId,
        position,
        // Een intussen verwijderd product laat alleen de verwijzing vervallen.
        productId: line.productId && maxByProduct.has(line.productId) ? line.productId : null,
        description: line.description,
        quantity: (amounts[position].quantity / 100).toFixed(2),
        unit: line.unit,
        priceExcl: (amounts[position].priceExcl / 10_000).toFixed(4),
        priceIncl: euros(amounts[position].priceIncl),
        priceBasis: line.priceBasis,
        vatRate: line.vatRate,
      })),
    );
    return { ok: true };
  });
  revalidatePath("/facturen");
  return result;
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
    await tx.insert(invoiceLine).values(
      creditLines.map(({ position, productId, description, quantity, unit, priceExcl, priceIncl, priceBasis, vatRate }) => ({
        organizationId,
        invoiceId: credit.id,
        position,
        productId,
        description,
        quantity,
        unit,
        priceExcl,
        priceIncl,
        priceBasis,
        vatRate,
      })),
    );
    return { ok: true };
  });
  revalidatePath("/facturen");
  return result;
}
