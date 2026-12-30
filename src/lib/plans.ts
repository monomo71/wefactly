import "server-only";

import { asc, eq } from "drizzle-orm";

import { db } from "@/db";
import { modulePrice, organization, plan, planGift, planSettings } from "@/db/schema";
import { addonModules } from "@/lib/modules";

export type Plan = typeof plan.$inferSelect;

export const FREE_PLAN = "free";

export async function listPlans() {
  return db.select().from(plan).orderBy(asc(plan.position), asc(plan.name));
}

export async function getPlanSettings() {
  const [row] = await db.select().from(planSettings);
  if (row) return row;
  const [created] = await db.insert(planSettings).values({ id: 1 }).onConflictDoNothing().returning();
  return created ?? (await db.select().from(planSettings))[0];
}

/** Elke module met zijn prijs, ook als die nog niet is ingesteld. */
export async function listModulePrices() {
  const rows = new Map((await db.select().from(modulePrice)).map((row) => [row.moduleKey, row]));
  return addonModules.map(({ key, name, description }) => ({ key, name, description, yearPrice: rows.get(key)?.yearPrice ?? 0, isForSale: rows.get(key)?.isForSale ?? false }));
}

/** Modules die bij het pakket zelf horen. */
export function includedModules({ kind, modules }: Pick<Plan, "kind" | "modules">): string[] {
  return kind === "all" ? addonModules.map((item) => item.key) : kind === "custom" ? modules : [];
}

/** Alle cadeaus, ook als ze zijn afgelopen. */
export async function listGifts() {
  return db
    .select({ organizationId: planGift.organizationId, organizationName: organization.name, planId: planGift.planId, until: planGift.until, note: planGift.note, givenByName: planGift.givenByName })
    .from(planGift)
    .innerJoin(organization, eq(organization.id, planGift.organizationId));
}
