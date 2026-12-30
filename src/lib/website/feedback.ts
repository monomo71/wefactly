"use server";

import { and, eq, isNotNull, sql } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import { sitePage, siteQuestion } from "@/db/schema";
import { mayContinue } from "@/lib/rate-limit";

import { isSiteEnabled } from "./store";

const schema = z.object({ kind: z.enum(["article", "question"]), id: z.uuid(), helped: z.boolean() });

/** Telt of een artikel of antwoord hielp. We bewaren alleen het aantal, niets over de bezoeker. */
export async function sendFeedback(kind: "article" | "question", id: string, helped: boolean) {
  const parsed = schema.safeParse({ kind, id, helped });
  if (!parsed.success || !(await isSiteEnabled()) || !(await mayContinue("hielp", { perVisitor: 30, total: 3000, seconds: 3600 }))) return;
  if (kind === "article") {
    const column = helped ? sitePage.helpedCount : sitePage.notHelpedCount;
    await db.update(sitePage).set({ [helped ? "helpedCount" : "notHelpedCount"]: sql`${column} + 1` }).where(and(eq(sitePage.id, id), eq(sitePage.kind, "article"), isNotNull(sitePage.published)));
  } else {
    const column = helped ? siteQuestion.helpedCount : siteQuestion.notHelpedCount;
    await db.update(siteQuestion).set({ [helped ? "helpedCount" : "notHelpedCount"]: sql`${column} + 1` }).where(and(eq(siteQuestion.id, id), eq(siteQuestion.isPublished, true)));
  }
}
