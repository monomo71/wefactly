"use server";

import { revalidatePath } from "next/cache";
import { and, eq, notInArray } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import { organization, organizationModule } from "@/db/schema";
import type { ActionResult } from "@/lib/action-result";
import { addonModules, type ModuleKey } from "@/lib/modules";
import { getOrganizationDetails, type OrganizationDetails } from "@/lib/organizations";
import { requirePlatformAdmin } from "@/lib/session";

const inputSchema = z.object({
  organizationId: z.string().min(1),
  modules: z.array(z.enum(addonModules.map((item) => item.key) as [ModuleKey, ...ModuleKey[]])),
});

export async function setOrganizationModules(organizationId: string, modules: string[]): Promise<ActionResult> {
  await requirePlatformAdmin();
  const parsed = inputSchema.safeParse({ organizationId, modules });
  if (!parsed.success) return { ok: false, message: "Onbekende module." };
  const input = parsed.data;

  await db.transaction(async (tx) => {
    await tx
      .delete(organizationModule)
      .where(and(eq(organizationModule.organizationId, input.organizationId), notInArray(organizationModule.moduleKey, input.modules)));
    if (input.modules.length > 0) {
      await tx
        .insert(organizationModule)
        .values(input.modules.map((moduleKey) => ({ organizationId: input.organizationId, moduleKey })))
        .onConflictDoNothing();
    }
  });

  revalidatePath("/beheer");
  return { ok: true };
}

export type DetailsResult = { ok: true; details: OrganizationDetails } | { ok: false; message: string };

export async function loadOrganization(id: string): Promise<DetailsResult> {
  await requirePlatformAdmin();
  const [found] = await db.select({ id: organization.id }).from(organization).where(eq(organization.id, String(id)));
  if (!found) return { ok: false, message: "Dit bedrijf bestaat niet meer." };
  return { ok: true, details: await getOrganizationDetails(found.id) };
}
