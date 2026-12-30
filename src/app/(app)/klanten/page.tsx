import type { Metadata } from "next";
import { asc, desc, eq } from "drizzle-orm";

import { db } from "@/db";
import { customer, customerContact, customerGroup } from "@/db/schema";
import { requireOrganization } from "@/lib/session";
import { getSettings } from "@/lib/settings";

import { CustomersView } from "./customers-view";

export const metadata: Metadata = { title: "Klanten" };

export default async function CustomersPage() {
  const { organization } = await requireOrganization();
  const [customers, contacts, groups, settings] = await Promise.all([
    db.select().from(customer).where(eq(customer.organizationId, organization.id)).orderBy(desc(customer.createdAt)),
    db.select().from(customerContact).where(eq(customerContact.organizationId, organization.id)).orderBy(asc(customerContact.position)),
    db
      .select({ id: customerGroup.id, name: customerGroup.name })
      .from(customerGroup)
      .where(eq(customerGroup.organizationId, organization.id))
      .orderBy(asc(customerGroup.name)),
    getSettings(organization),
  ]);
  const contactsByCustomer = Map.groupBy(contacts, (contact) => contact.customerId);

  return (
    <CustomersView
      customers={customers.map((item) => ({
        id: item.id,
        number: item.number,
        name: item.name,
        kind: item.kind,
        groupId: item.groupId,
        email: item.email,
        invoiceEmail: item.invoiceEmail,
        phone: item.phone,
        mobile: item.mobile,
        website: item.website,
        street: item.street,
        zipCode: item.zipCode,
        city: item.city,
        country: item.country,
        cocNumber: item.cocNumber,
        vatNumber: item.vatNumber,
        iban: item.iban,
        paymentTermDays: item.paymentTermDays,
        autoReminders: item.autoReminders,
        notes: item.notes,
        contacts: (contactsByCustomer.get(item.id) ?? []).map(({ id, name, jobTitle, email, phone, mobile, notes, isPrimary }) => ({
          id,
          name,
          jobTitle,
          email,
          phone,
          mobile,
          notes,
          isPrimary,
        })),
      }))}
      groups={groups}
      defaultPaymentTermDays={settings.paymentTermDays}
    />
  );
}
