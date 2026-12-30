import "server-only";

import { and, asc, eq, inArray } from "drizzle-orm";

import { db } from "@/db";
import { customer, customerContact, product, productUnit } from "@/db/schema";
import type { DocumentOptions, LineValues, ParsedLine } from "@/lib/document-lines";
import type { FieldErrors } from "@/lib/form-result";
import { type AmountLine, type InvoiceParties, type InvoiceTotals, toAmountLine } from "@/lib/invoice";
import { formatPriceInput, formatQuantity } from "@/lib/price";
import { getSettings } from "@/lib/settings";

/** Wat offertes en facturen delen aan de kant van de database. */

const euros = (cents: number) => (cents / 100).toFixed(2);

export function totalColumns(totals: Pick<InvoiceTotals, "excl" | "vat" | "incl">) {
  return { totalExcl: euros(totals.excl), totalVat: euros(totals.vat), totalIncl: euros(totals.incl) };
}

type StoredLine = {
  productId: string | null;
  description: string;
  quantity: string;
  unit: string;
  priceExcl: string;
  priceIncl: string;
  priceBasis: "excl" | "incl";
  vatRate: number;
};

function priceText(line: Pick<StoredLine, "priceExcl" | "priceIncl" | "priceBasis" | "vatRate">) {
  const amount = toAmountLine({ ...line, quantity: "1" });
  return formatPriceInput({ excl: amount.priceExcl, incl: amount.priceIncl }, line.priceBasis);
}

/** Zet een regel uit de database om naar de velden van het formulier. */
export function toLineValues(line: StoredLine): LineValues {
  return {
    productId: line.productId,
    description: line.description,
    quantity: formatQuantity(Math.round(Number(line.quantity) * 100)),
    unit: line.unit,
    price: priceText(line),
    priceBasis: line.priceBasis,
    vatRate: String(line.vatRate),
  };
}

/** Kopieert de inhoud van een regel, voor een factuur uit een offerte of een creditfactuur. */
export function copyLine({ position, productId, description, quantity, unit, priceExcl, priceIncl, priceBasis, vatRate }: StoredLine & { position: number }) {
  return { position, productId, description, quantity, unit, priceExcl, priceIncl, priceBasis, vatRate };
}

/** Controleert klant en maximale hoeveelheden, en geeft de regels zoals ze worden opgeslagen. */
export async function prepareLines(organizationId: string, customerId: string, lines: ParsedLine[], amounts: AmountLine[]) {
  const productIds = lines.flatMap((line) => line.productId ?? []);
  const [[buyer], products] = await Promise.all([
    db.select({ id: customer.id }).from(customer).where(and(eq(customer.id, customerId), eq(customer.organizationId, organizationId))),
    productIds.length > 0
      ? db
          .select({ id: product.id, maxQuantity: product.maxQuantity })
          .from(product)
          .where(and(inArray(product.id, productIds), eq(product.organizationId, organizationId)))
      : [],
  ]);

  const errors: FieldErrors = {};
  if (!buyer) errors.customerId = "Deze klant bestaat niet meer.";
  const maxByProduct = new Map(products.map((item) => [item.id, item.maxQuantity]));
  lines.forEach((line, index) => {
    const max = line.productId ? maxByProduct.get(line.productId) : null;
    if (max && Math.abs(amounts[index].quantity) > max * 100) errors[`lines.${index}.quantity`] = `Maximaal ${max} voor dit product.`;
  });
  if (Object.keys(errors).length > 0) return { ok: false as const, errors };

  const rows = lines.map((line, position) => ({
    organizationId,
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
  }));
  return { ok: true as const, rows };
}

/** Keuzelijsten voor het formulier. */
export async function getDocumentOptions(organizationId: string): Promise<DocumentOptions> {
  const [customers, products, units] = await Promise.all([
    db
      .select({ id: customer.id, number: customer.number, name: customer.name, paymentTermDays: customer.paymentTermDays })
      .from(customer)
      .where(eq(customer.organizationId, organizationId))
      .orderBy(asc(customer.name)),
    db
      .select({ product, unit: productUnit.name })
      .from(product)
      .leftJoin(productUnit, and(eq(productUnit.id, product.unitId), eq(productUnit.organizationId, product.organizationId)))
      .where(eq(product.organizationId, organizationId))
      .orderBy(asc(product.name)),
    db.select({ name: productUnit.name }).from(productUnit).where(eq(productUnit.organizationId, organizationId)).orderBy(asc(productUnit.name)),
  ]);
  return {
    customers,
    products: products.map(({ product: item, unit }) => ({
      id: item.id,
      number: item.number,
      name: item.name,
      description: item.description,
      unit: unit ?? "",
      price: priceText(item),
      priceBasis: item.priceBasis,
      vatRate: item.vatRate,
    })),
    units: units.map((unit) => unit.name),
  };
}

/** Bedrijfsgegevens zoals ze op een offerte of factuur komen. */
export function toCompanyParty(settings: Awaited<ReturnType<typeof getSettings>>): InvoiceParties["company"] {
  return {
    name: settings.companyName,
    street: settings.street,
    zipCode: settings.zipCode,
    city: settings.city,
    country: settings.country,
    email: settings.email,
    phone: settings.phone || settings.mobile,
    website: settings.website,
    cocNumber: settings.cocNumber,
    vatNumber: settings.vatNumber,
    iban: settings.iban,
    accountHolder: settings.accountHolder,
    logoId: settings.logoId,
    logoSize: settings.logoSize,
  };
}

type Reader = Pick<typeof db, "select">;

/** Gegevens van bedrijf en klant zoals ze nu zijn. Bij versturen of definitief maken worden ze op het document vastgelegd. */
export async function getCurrentParties(reader: Reader, organization: { id: string; name: string }, customerId: string): Promise<InvoiceParties> {
  const settings = await getSettings(organization);
  const [buyer] = await reader
    .select()
    .from(customer)
    .where(and(eq(customer.id, customerId), eq(customer.organizationId, organization.id)));
  const [contact] = await reader
    .select({ name: customerContact.name })
    .from(customerContact)
    .where(and(eq(customerContact.customerId, customerId), eq(customerContact.organizationId, organization.id), eq(customerContact.isPrimary, true)));

  return {
    company: toCompanyParty(settings),
    customer: {
      number: buyer.number,
      name: buyer.name,
      contactName: contact?.name ?? "",
      street: buyer.street,
      zipCode: buyer.zipCode,
      city: buyer.city,
      country: buyer.country,
      vatNumber: buyer.vatNumber,
    },
  };
}
