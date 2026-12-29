"use server";

import { revalidatePath } from "next/cache";
import { and, eq, notInArray } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import { organizationModule } from "@/db/schema";
import type { ActionResult } from "@/lib/action-result";
import { addonModules, type ModuleKey } from "@/lib/modules";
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
