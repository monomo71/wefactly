"use server";

import { z } from "zod";

import { db } from "@/db";
import { cookieChoice } from "@/db/schema";
import { mayContinue } from "@/lib/rate-limit";

import { isSiteEnabled } from "./store";

const schema = z.object({ id: z.uuid(), choices: z.partialRecord(z.enum(["analytics", "ads", "meta"]), z.boolean()) });

/** Bewaart de keuze als bewijs van toestemming, zonder te weten van wie die is. */
export async function recordCookieChoice(id: string, choices: Record<string, boolean>) {
  const parsed = schema.safeParse({ id, choices });
  if (!parsed.success || !(await isSiteEnabled()) || !(await mayContinue("cookies", { perVisitor: 30, total: 5000, seconds: 3600 }))) return;
  await db.insert(cookieChoice).values({ id: parsed.data.id, choices: parsed.data.choices as Record<string, boolean> }).onConflictDoNothing();
}
