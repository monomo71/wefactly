import "server-only";

import { and, asc, eq } from "drizzle-orm";

import { db } from "@/db";
import { customer, customerContact, invoice, invoiceLine } from "@/db/schema";
import type { InvoiceParties } from "@/lib/invoice";
import { getSettings } from "@/lib/settings";

type Reader = Pick<typeof db, "select">;

/** Gegevens van bedrijf en klant zoals ze nu zijn. Bij definitief maken worden ze op de factuur vastgelegd. */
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
    company: {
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
    },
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

/** Alles wat op de pdf komt, of null als de factuur niet bij deze organisatie hoort. */
export async function getInvoiceDocument(organization: { id: string; name: string }, invoiceId: string) {
  const [found] = await db
    .select()
    .from(invoice)
    .where(and(eq(invoice.id, invoiceId), eq(invoice.organizationId, organization.id)));
  if (!found) return null;

  const ofOrganization = eq(invoiceLine.organizationId, organization.id);
  const [lines, parties, credited] = await Promise.all([
    db.select().from(invoiceLine).where(and(eq(invoiceLine.invoiceId, found.id), ofOrganization)).orderBy(asc(invoiceLine.position)),
    found.parties ?? getCurrentParties(db, organization, found.customerId),
    found.creditsInvoiceId
      ? db
          .select({ number: invoice.number })
          .from(invoice)
          .where(and(eq(invoice.id, found.creditsInvoiceId), eq(invoice.organizationId, organization.id)))
      : [],
  ]);
  return { invoice: found, lines, parties, creditedNumber: credited[0]?.number ?? null };
}

export type InvoiceDocumentData = NonNullable<Awaited<ReturnType<typeof getInvoiceDocument>>>;
