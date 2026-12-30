"use server";

import { revalidatePath } from "next/cache";
import { count, eq } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import { modulePrice, organization, plan, planGift, planSettings } from "@/db/schema";
import type { ActionResult } from "@/lib/action-result";
import { today } from "@/lib/dates";
import { type FormResult, invalid } from "@/lib/form-result";
import { addonModules, type ModuleKey } from "@/lib/modules";
import { FREE_PLAN, getPlanSettings } from "@/lib/plans";
import { parsePrice } from "@/lib/price";
import { requirePlatformAdmin } from "@/lib/session";

const MAX_CENTS = 10_000_000;
const PRICE = "Vul een bedrag in, bijvoorbeeld 12,00.";
/** Bedrag uit een invoerveld, als centen. */
const cents = z.string().transform((value, context) => {
  const parsed = parsePrice(value, 2);
  if (parsed === null || parsed / 100 > MAX_CENTS) {
    context.addIssue({ code: "custom", message: PRICE });
    return z.NEVER;
  }
  return parsed / 100;
});
const whole = (min: number, max: number) => z.string().trim().regex(/^\d+$/, "Vul een heel getal in.").transform(Number).pipe(z.number().min(min, `Vul minimaal ${min} in.`).max(max, `Vul maximaal ${max} in.`));
const moduleKeys = addonModules.map((item) => item.key) as [ModuleKey, ...ModuleKey[]];

const baseSchema = z.object({
  name: z.string().trim().min(2, "Vul een naam in.").max(60, "Gebruik maximaal 60 tekens."),
  description: z.string().trim().max(300, "Gebruik maximaal 300 tekens."),
});
const limitSchema = z.object({ invoiceLimit: z.union([z.string().trim().length(0).transform(() => null), whole(1, 100_000)], "Vul een heel getal in, of laat het leeg.") });
const priceSchema = z.object({ yearPrice: cents });
const bundleSchema = z
  .object({ minModules: whole(2, 50), freeModules: whole(1, 49) })
  .refine((value) => value.freeModules < value.minModules, { path: ["freeModules"], message: "Dit moet minder zijn dan het aantal modules." });

/** Leest de velden die bij dit soort pakket horen. De rest blijft zoals het was. */
function readPlan(kind: (typeof plan.$inferSelect)["kind"], values: Record<string, FormDataEntryValue>) {
  const isPublic = "isPublic" in values;
  switch (kind) {
    case "free":
      return baseSchema.extend({ invoiceLimit: whole(1, 100_000) }).safeParse(values);
    case "basic":
      return baseSchema.extend(priceSchema.shape).transform((value) => ({ ...value, isPublic })).safeParse(values);
    case "bundle":
      return baseSchema.extend(priceSchema.shape).and(bundleSchema).transform((value) => ({ ...value, isPublic })).safeParse(values);
    case "all":
      return baseSchema
        .extend(priceSchema.shape)
        .refine((value) => !isPublic || value.yearPrice > 0, { path: ["yearPrice"], message: "Vul eerst een prijs in. Daarna kun je het pakket aan klanten tonen." })
        .transform((value) => ({ ...value, isPublic }))
        .safeParse(values);
    case "custom":
      return baseSchema
        .extend({ ...priceSchema.shape, ...limitSchema.shape })
        .transform((value) => ({ ...value, modules: moduleKeys.filter((key) => `module.${key}` in values) as string[] }))
        .safeParse(values);
  }
}

/** Zonder `id` wordt het een nieuw eigen pakket. */
export async function savePlan(id: string | null, values: Record<string, FormDataEntryValue>): Promise<FormResult> {
  await requirePlatformAdmin();
  const [current] = id === null ? [] : await db.select({ kind: plan.kind }).from(plan).where(eq(plan.id, String(id)));
  if (id !== null && !current) return { ok: false, message: "Dit pakket bestaat niet meer." };
  const parsed = readPlan(current?.kind ?? "custom", values);
  if (!parsed.success) return invalid(parsed.error);
  if (id === null) await db.insert(plan).values({ ...parsed.data, kind: "custom" });
  else await db.update(plan).set(parsed.data).where(eq(plan.id, id));
  revalidatePath("/beheer", "layout");
  return { ok: true };
}

export async function deletePlan(id: string): Promise<ActionResult> {
  await requirePlatformAdmin();
  const result = await db.transaction(async (tx): Promise<ActionResult> => {
    const [found] = await tx.select({ kind: plan.kind }).from(plan).where(eq(plan.id, String(id))).for("update");
    if (!found) return { ok: false, message: "Dit pakket bestaat niet meer." };
    if (found.kind !== "custom") return { ok: false, message: "Een vast pakket kun je niet verwijderen." };
    const [{ total }] = await tx.select({ total: count() }).from(planGift).where(eq(planGift.planId, id));
    if (total > 0) return { ok: false, message: "Er zijn nog bedrijven met dit pakket. Geef die eerst een ander pakket." };
    await tx.delete(plan).where(eq(plan.id, id));
    return { ok: true };
  });
  revalidatePath("/beheer", "layout");
  return result;
}

const giftSchema = z.object({
  planId: z.string().min(1),
  until: z.union([z.literal("").transform(() => null), z.iso.date("Vul een datum in.").refine((value) => value >= today(), "Kies vandaag of een latere dag.")], "Kies vandaag of een latere dag."),
  note: z.string().trim().max(500, "Gebruik maximaal 500 tekens."),
});

/** Geeft een bedrijf een pakket cadeau. Het gratis pakket kiezen haalt het cadeau weg. */
export async function giveOrganizationPlan(organizationId: string, values: Record<string, FormDataEntryValue>): Promise<FormResult> {
  const { user } = await requirePlatformAdmin();
  const parsed = giftSchema.safeParse(values.planId === FREE_PLAN ? { planId: FREE_PLAN, until: "", note: "" } : values);
  if (!parsed.success) return invalid(parsed.error);
  const result = await db.transaction(async (tx): Promise<FormResult> => {
    const [found] = await tx.select({ id: organization.id }).from(organization).where(eq(organization.id, String(organizationId))).for("key share");
    if (!found) return { ok: false, message: "Dit bedrijf bestaat niet meer." };
    if (parsed.data.planId === FREE_PLAN) {
      await tx.delete(planGift).where(eq(planGift.organizationId, found.id));
      return { ok: true };
    }
    const [chosen] = await tx.select({ id: plan.id }).from(plan).where(eq(plan.id, parsed.data.planId)).for("key share");
    if (!chosen) return { ok: false, errors: { planId: "Dit pakket bestaat niet meer." } };
    const row = { ...parsed.data, givenByName: user.name, givenAt: new Date() };
    await tx.insert(planGift).values({ ...row, organizationId: found.id }).onConflictDoUpdate({ target: planGift.organizationId, set: row });
    return { ok: true };
  });
  revalidatePath("/beheer", "layout");
  return result;
}

/** Zet de limiet en de pagina Pakket aan of uit, voor alle bedrijven. */
export async function setPlansEnabled(isEnabled: boolean): Promise<ActionResult> {
  await requirePlatformAdmin();
  await getPlanSettings();
  await db.update(planSettings).set({ isEnabled: isEnabled === true }).where(eq(planSettings.id, 1));
  revalidatePath("/", "layout");
  return { ok: true };
}

const settingsSchema = z.object({ quarterPercent: whole(0, 100), quarterCosts: cents, monthPercent: whole(0, 100), monthCosts: cents, graceDays: whole(0, 60) });

export async function savePlanSettings(values: Record<string, FormDataEntryValue>): Promise<FormResult> {
  await requirePlatformAdmin();
  const errors: Record<string, string> = {};
  const parsed = settingsSchema.safeParse(values);
  if (!parsed.success) Object.assign(errors, (invalid(parsed.error) as Extract<FormResult, { ok: false }>).errors);
  const prices = moduleKeys.map((moduleKey) => {
    const price = cents.safeParse(values[`price.${moduleKey}`] ?? "");
    const isForSale = `sale.${moduleKey}` in values;
    if (!price.success) errors[`price.${moduleKey}`] = PRICE;
    else if (isForSale && price.data === 0) errors[`price.${moduleKey}`] = "Vul eerst een prijs in. Daarna kan de module te koop.";
    return { moduleKey, yearPrice: price.data ?? 0, isForSale };
  });
  if (!parsed.success || Object.keys(errors).length > 0) return { ok: false, errors };

  await getPlanSettings();
  await db.transaction(async (tx) => {
    await tx.update(planSettings).set(parsed.data).where(eq(planSettings.id, 1));
    for (const row of prices) await tx.insert(modulePrice).values(row).onConflictDoUpdate({ target: modulePrice.moduleKey, set: row });
  });
  revalidatePath("/beheer", "layout");
  return { ok: true };
}
