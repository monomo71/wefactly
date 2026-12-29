"use server";

import { revalidatePath } from "next/cache";
import { and, eq, ne, sql } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import { customer, customerGroup } from "@/db/schema";
import { type FormResult, invalid, notAllowed } from "@/lib/form-result";
import { canManageOrganization } from "@/lib/roles";
import { requireOrganization } from "@/lib/session";

const nameSchema = z.object({ name: z.string().trim().min(2, "Vul een naam van minimaal 2 tekens in.").max(60, "Gebruik maximaal 60 tekens.") });
const idSchema = z.uuid();

function refresh() {
  revalidatePath("/instellingen/klantgroepen");
  revalidatePath("/klanten");
}

export async function saveCustomerGroup(id: string | null, values: { name: string }): Promise<FormResult> {
  const { organization } = await requireOrganization();
  if (!canManageOrganization(organization.role)) return notAllowed;
  const parsed = nameSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error);
  if (id !== null && !idSchema.safeParse(id).success) return { ok: false, message: "Deze groep bestaat niet meer." };
  const { name } = parsed.data;

  const [duplicate] = await db
    .select({ id: customerGroup.id })
    .from(customerGroup)
    .where(
      and(
        eq(customerGroup.organizationId, organization.id),
        sql`lower(${customerGroup.name}) = lower(${name})`,
        id ? ne(customerGroup.id, id) : undefined,
      ),
    );
  if (duplicate) return { ok: false, errors: { name: "Deze groep bestaat al." } };

  if (id) {
    const updated = await db
      .update(customerGroup)
      .set({ name })
      .where(and(eq(customerGroup.id, id), eq(customerGroup.organizationId, organization.id)))
      .returning({ id: customerGroup.id });
    if (updated.length === 0) return { ok: false, message: "Deze groep bestaat niet meer." };
  } else {
    await db.insert(customerGroup).values({ organizationId: organization.id, name }).onConflictDoNothing();
  }
  refresh();
  return { ok: true };
}

export async function deleteCustomerGroup(id: string): Promise<FormResult> {
  const { organization } = await requireOrganization();
  if (!canManageOrganization(organization.role)) return notAllowed;
  if (!idSchema.safeParse(id).success) return { ok: false, message: "Deze groep bestaat niet meer." };

  await db.transaction(async (tx) => {
    await tx.update(customer).set({ groupId: null }).where(and(eq(customer.groupId, id), eq(customer.organizationId, organization.id)));
    await tx.delete(customerGroup).where(and(eq(customerGroup.id, id), eq(customerGroup.organizationId, organization.id)));
  });
  refresh();
  return { ok: true };
}
