"use server";

import { revalidatePath } from "next/cache";
import { and, eq, ne, sql } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import { customer, customerGroup, product, productGroup } from "@/db/schema";
import { type FormResult, invalid, notAllowed } from "@/lib/form-result";
import { canManageOrganization } from "@/lib/roles";
import { requireOrganization } from "@/lib/session";

const nameSchema = z.object({ name: z.string().trim().min(2, "Vul een naam van minimaal 2 tekens in.").max(60, "Gebruik maximaal 60 tekens.") });
const idSchema = z.uuid();

export type GroupKind = "customer" | "product";

// Beide soorten groepen hebben dezelfde kolommen, dus één keer dezelfde code met een andere tabel.
const kinds = {
  customer: { groups: customerGroup, items: customer, paths: ["/instellingen/klantgroepen", "/klanten"] },
  product: {
    groups: productGroup as unknown as typeof customerGroup,
    items: product as unknown as typeof customer,
    paths: ["/instellingen/productgroepen", "/producten"],
  },
};
const kindSchema = z.enum(["customer", "product"]);

export async function saveGroup(kind: GroupKind, id: string | null, values: { name: string }): Promise<FormResult> {
  const { groups, paths } = kinds[kindSchema.parse(kind)];
  const { organization } = await requireOrganization();
  if (!canManageOrganization(organization.role)) return notAllowed;
  const parsed = nameSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error);
  if (id !== null && !idSchema.safeParse(id).success) return { ok: false, message: "Deze groep bestaat niet meer." };
  const { name } = parsed.data;

  const [duplicate] = await db
    .select({ id: groups.id })
    .from(groups)
    .where(
      and(
        eq(groups.organizationId, organization.id),
        sql`lower(${groups.name}) = lower(${name})`,
        id ? ne(groups.id, id) : undefined,
      ),
    );
  if (duplicate) return { ok: false, errors: { name: "Deze groep bestaat al." } };

  if (id) {
    const updated = await db
      .update(groups)
      .set({ name })
      .where(and(eq(groups.id, id), eq(groups.organizationId, organization.id)))
      .returning({ id: groups.id });
    if (updated.length === 0) return { ok: false, message: "Deze groep bestaat niet meer." };
  } else {
    await db.insert(groups).values({ organizationId: organization.id, name }).onConflictDoNothing();
  }
  for (const path of paths) revalidatePath(path);
  return { ok: true };
}

export async function deleteGroup(kind: GroupKind, id: string): Promise<FormResult> {
  const { groups, items, paths } = kinds[kindSchema.parse(kind)];
  const { organization } = await requireOrganization();
  if (!canManageOrganization(organization.role)) return notAllowed;
  if (!idSchema.safeParse(id).success) return { ok: false, message: "Deze groep bestaat niet meer." };

  await db.transaction(async (tx) => {
    await tx.update(items).set({ groupId: null }).where(and(eq(items.groupId, id), eq(items.organizationId, organization.id)));
    await tx.delete(groups).where(and(eq(groups.id, id), eq(groups.organizationId, organization.id)));
  });
  for (const path of paths) revalidatePath(path);
  return { ok: true };
}
