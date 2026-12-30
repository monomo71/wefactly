"use server";

import { revalidatePath } from "next/cache";
import { sql } from "drizzle-orm";

import { db } from "@/db";
import { dashboardPreference } from "@/db/schema";
import { type ConfigurableTile, layoutSchema, tileSettings, type TilePlacement } from "@/lib/dashboard";
import type { FormResult } from "@/lib/form-result";
import { requireOrganization } from "@/lib/session";

const failed: FormResult = { ok: false, message: "Bewaren lukte niet. Ververs de pagina en probeer het opnieuw." };

/** Iedereen heeft een eigen indeling, ook wie geen beheerder is. */
export async function saveLayout(layout: TilePlacement[]): Promise<FormResult> {
  const { organization, user } = await requireOrganization();
  const parsed = layoutSchema.safeParse(layout);
  if (!parsed.success) return failed;
  await db
    .insert(dashboardPreference)
    .values({ organizationId: organization.id, userId: user.id, layout: parsed.data })
    .onConflictDoUpdate({ target: [dashboardPreference.organizationId, dashboardPreference.userId], set: { layout: parsed.data, updatedAt: new Date() } });
  revalidatePath("/dashboard");
  return { ok: true };
}

export async function saveTileSettings(tile: ConfigurableTile, settings: unknown): Promise<FormResult> {
  const { organization, user } = await requireOrganization();
  if (!Object.hasOwn(tileSettings, tile)) return failed;
  const parsed = tileSettings[tile].schema.safeParse(settings);
  if (!parsed.success) return failed;
  const tiles = { [tile]: parsed.data };
  await db
    .insert(dashboardPreference)
    .values({ organizationId: organization.id, userId: user.id, tiles })
    // Voegt toe, zodat de keuzes van andere tegels blijven staan.
    .onConflictDoUpdate({
      target: [dashboardPreference.organizationId, dashboardPreference.userId],
      set: { tiles: sql`${dashboardPreference.tiles} || ${JSON.stringify(tiles)}::jsonb`, updatedAt: new Date() },
    });
  revalidatePath("/dashboard");
  return { ok: true };
}
