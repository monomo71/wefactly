import "server-only";

import { and, eq } from "drizzle-orm";

import type { db } from "@/db";
import { invoice } from "@/db/schema";
import { today } from "@/lib/dates";
import type { InvoiceParties } from "@/lib/invoice";
import { takeNextNumber } from "@/lib/settings";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

const listMissing = (items: [string, string][]) => items.filter(([value]) => !value).map(([, label]) => label);

/** Wat er wettelijk of voor de betaling ontbreekt aan het bedrijf dat de factuur stuurt. */
export const missingOfCompany = (company: InvoiceParties["company"]) =>
  listMissing([
    [company.street, "straat"],
    [company.zipCode, "postcode"],
    [company.city, "plaats"],
    [company.country === "NL" ? company.cocNumber : "-", "KVK-nummer"],
    [company.vatNumber, "btw-nummer"],
    [company.iban, "IBAN"],
  ]);

export const missingOfCustomer = (buyer: Pick<InvoiceParties["customer"], "street" | "zipCode" | "city">) =>
  listMissing([
    [buyer.street, "straat"],
    [buyer.zipCode, "postcode"],
    [buyer.city, "plaats"],
  ]);

/** Geeft een concept het volgende nummer en legt de gegevens vast. Controleer eerst of alles compleet is. */
export async function numberInvoice(tx: Transaction, organizationId: string, id: string, values: Partial<typeof invoice.$inferInsert> & { parties: InvoiceParties }) {
  const number = await takeNextNumber(tx, organizationId, "invoice", async (candidate) => {
    const [taken] = await tx
      .select({ id: invoice.id })
      .from(invoice)
      .where(and(eq(invoice.organizationId, organizationId), eq(invoice.number, candidate)));
    return Boolean(taken);
  });
  await tx.update(invoice).set({ ...values, status: "final", number, finalizedOn: today() }).where(and(eq(invoice.id, id), eq(invoice.organizationId, organizationId)));
  return number;
}
