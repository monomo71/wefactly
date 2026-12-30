"use server";

import { revalidatePath } from "next/cache";
import { and, eq, ne, sql } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import { customer, customerGroup, product, productGroup, productUnit } from "@/db/schema";
import { refused } from "@/lib/access";
import { type FormResult, invalid, notAllowed } from "@/lib/form-result";
import { canManageOrganization } from "@/lib/roles";
import { requireOrganization } from "@/lib/session";

const nameSchema = (minimum: number) =>
  z.object({ name: z.string().trim().min(minimum, `Vul een naam van minimaal ${minimum} teken${minimum === 1 ? "" : "s"} in.`).max(60, "Gebruik maximaal 60 tekens.") });
const idSchema = z.uuid();

export type GroupKind = "customer" | "product" | "unit";
type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

// Deze lijsten hebben dezelfde kolommen, dus één keer dezelfde code met een andere tabel.
const kinds = {
  customer: {
    groups: customerGroup,
    noun: "groep",
    minimum: 2,
    paths: ["/instellingen/klantgroepen", "/klanten"],
    release: (tx: Transaction, id: string, organizationId: string) =>
      tx.update(customer).set({ groupId: null }).where(and(eq(customer.groupId, id), eq(customer.organizationId, organizationId))),
  },
  product: {
    groups: productGroup as unknown as typeof customerGroup,
    noun: "groep",
    minimum: 2,
    paths: ["/instellingen/productgroepen", "/producten"],
    release: (tx: Transaction, id: string, organizationId: string) =>
      tx.update(product).set({ groupId: null }).where(and(eq(product.groupId, id), eq(product.organizationId, organizationId))),
  },
  unit: {
    groups: productUnit as unknown as typeof customerGroup,
    noun: "eenheid",
    minimum: 1,
    paths: ["/instellingen/eenheden", "/producten"],
    release: (tx: Transaction, id: string, organizationId: string) =>
      tx.update(product).set({ unitId: null }).where(and(eq(product.unitId, id), eq(product.organizationId, organizationId))),
  },
};
const kindSchema = z.enum(["customer", "product", "unit"]);

export async function saveGroup(kind: GroupKind, id: string | null, values: { name: string }): Promise<FormResult> {
  const { groups, noun, minimum, paths } = kinds[kindSchema.parse(kind)];
  const { organization } = await requireOrganization();
  if (organization.restriction) return refused(organization.restriction);
  if (!canManageOrganization(organization.role)) return notAllowed;
  const parsed = nameSchema(minimum).safeParse(values);
  if (!parsed.success) return invalid(parsed.error);
  if (id !== null && !idSchema.safeParse(id).success) return { ok: false, message: `Deze ${noun} bestaat niet meer.` };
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
  if (duplicate) return { ok: false, errors: { name: `Deze ${noun} bestaat al.` } };

  if (id) {
    const updated = await db
      .update(groups)
      .set({ name })
      .where(and(eq(groups.id, id), eq(groups.organizationId, organization.id)))
      .returning({ id: groups.id });
    if (updated.length === 0) return { ok: false, message: `Deze ${noun} bestaat niet meer.` };
  } else {
    await db.insert(groups).values({ organizationId: organization.id, name }).onConflictDoNothing();
  }
  for (const path of paths) revalidatePath(path);
  return { ok: true };
}

export async function deleteGroup(kind: GroupKind, id: string): Promise<FormResult> {
  const { groups, noun, paths, release } = kinds[kindSchema.parse(kind)];
  const { organization } = await requireOrganization();
  if (organization.restriction) return refused(organization.restriction);
  if (!canManageOrganization(organization.role)) return notAllowed;
  if (!idSchema.safeParse(id).success) return { ok: false, message: `Deze ${noun} bestaat niet meer.` };

  await db.transaction(async (tx) => {
    await release(tx, id, organization.id);
    await tx.delete(groups).where(and(eq(groups.id, id), eq(groups.organizationId, organization.id)));
  });
  for (const path of paths) revalidatePath(path);
  return { ok: true };
}
