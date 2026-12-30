"use server";

import { revalidatePath } from "next/cache";
import { and, eq, notInArray } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import { customer, customerContact, customerGroup, invoice, quote } from "@/db/schema";
import { refused } from "@/lib/access";
import { type FormResult, invalid } from "@/lib/form-result";
import { requireOrganization } from "@/lib/session";
import { takeNextNumber } from "@/lib/settings";

import { customerSchema, type CustomerFormValues } from "./customer";

const gone: FormResult = { ok: false, message: "Deze klant bestaat niet meer." };

export async function saveCustomer(id: string | null, values: CustomerFormValues): Promise<FormResult> {
  const { organization } = await requireOrganization();
  if (organization.restriction) return refused(organization.restriction);
  const organizationId = organization.id;
  if (id !== null && !z.uuid().safeParse(id).success) return gone;
  const parsed = customerSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error);
  const { contacts, ...fields } = parsed.data;

  if (fields.groupId) {
    const [group] = await db
      .select({ id: customerGroup.id })
      .from(customerGroup)
      .where(and(eq(customerGroup.id, fields.groupId), eq(customerGroup.organizationId, organizationId)));
    if (!group) return { ok: false, errors: { groupId: "Deze groep bestaat niet meer." } };
  }

  const saved = await db.transaction(async (tx) => {
    let customerId = id;
    if (customerId) {
      const updated = await tx
        .update(customer)
        .set(fields)
        .where(and(eq(customer.id, customerId), eq(customer.organizationId, organizationId)))
        .returning({ id: customer.id });
      if (updated.length === 0) return false;
    } else {
      const number = await takeNextNumber(tx, organizationId, "customer", async (candidate) => {
        const [taken] = await tx
          .select({ id: customer.id })
          .from(customer)
          .where(and(eq(customer.organizationId, organizationId), eq(customer.number, candidate)));
        return Boolean(taken);
      });
      const [created] = await tx.insert(customer).values({ ...fields, organizationId, number }).returning({ id: customer.id });
      customerId = created.id;
    }

    const ofCustomer = and(eq(customerContact.customerId, customerId), eq(customerContact.organizationId, organizationId));
    const keep = contacts.flatMap((contact) => contact.id ?? []);
    await tx.delete(customerContact).where(and(ofCustomer, notInArray(customerContact.id, keep)));
    // Eerst niemand hoofdcontact, zodat er tijdens het wisselen nooit twee zijn.
    await tx.update(customerContact).set({ isPrimary: false }).where(ofCustomer);
    for (const [position, { id: contactId, ...contact }] of contacts.entries()) {
      const updated = contactId
        ? await tx
            .update(customerContact)
            .set({ ...contact, position })
            .where(and(ofCustomer, eq(customerContact.id, contactId)))
            .returning({ id: customerContact.id })
        : [];
      if (updated.length === 0) await tx.insert(customerContact).values({ ...contact, position, organizationId, customerId });
    }
    return true;
  });

  if (!saved) return gone;
  revalidatePath("/klanten");
  return { ok: true };
}

export async function deleteCustomer(id: string): Promise<FormResult> {
  const { organization } = await requireOrganization();
  if (organization.restriction) return refused(organization.restriction);
  if (!z.uuid().safeParse(id).success) return gone;
  const [invoices, quotes] = await Promise.all([
    db.$count(invoice, and(eq(invoice.customerId, id), eq(invoice.organizationId, organization.id))),
    db.$count(quote, and(eq(quote.customerId, id), eq(quote.organizationId, organization.id))),
  ]);
  if (invoices + quotes > 0) return { ok: false, message: "Deze klant heeft facturen of offertes en kan daarom niet worden verwijderd." };
  const deleted = await db
    .delete(customer)
    .where(and(eq(customer.id, id), eq(customer.organizationId, organization.id)))
    .returning({ id: customer.id });
  if (deleted.length === 0) return gone;
  revalidatePath("/klanten");
  return { ok: true };
}
