"use server";

import { revalidatePath } from "next/cache";
import { and, eq, max, ne, sql } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import { siteCategory, siteQuestion } from "@/db/schema";
import type { ActionResult } from "@/lib/action-result";
import { type FormResult, invalid } from "@/lib/form-result";
import { requirePlatformAdmin } from "@/lib/session";
import { isCategory } from "@/lib/website/library";
import { DEFAULT_LOCALE } from "@/lib/website/shared";

const refresh = () => revalidatePath("/", "layout");
const isId = (id: unknown): id is string => z.uuid().safeParse(id).success;

const questionSchema = z.object({
  question: z.string().trim().min(1, "Vul een vraag in.").max(200, "Gebruik maximaal 200 tekens."),
  answer: z.string().trim().min(1, "Vul een antwoord in.").max(2000, "Gebruik maximaal 2000 tekens."),
  categoryId: z.uuid().nullable(),
  moreHref: z.string().max(200).regex(/^(|\/[a-z0-9/-]*)$/, "Kies een pagina uit de lijst."),
  isPublished: z.boolean(),
});
const QUESTION_GONE = { ok: false as const, message: "Deze vraag bestaat niet meer." };

export async function saveQuestion(id: string | null, data: FormData): Promise<FormResult> {
  await requirePlatformAdmin();
  const parsed = questionSchema.safeParse({ question: data.get("question"), answer: data.get("answer"), categoryId: data.get("categoryId") || null, moreHref: data.get("moreHref") ?? "", isPublished: data.has("isPublished") });
  if (!parsed.success) return invalid(parsed.error);
  if (parsed.data.categoryId && !(await isCategory("question", parsed.data.categoryId))) return { ok: false, errors: { categoryId: "Deze rubriek bestaat niet meer." } };
  if (id === null) {
    const [last] = await db.select({ position: max(siteQuestion.position) }).from(siteQuestion);
    await db.insert(siteQuestion).values({ ...parsed.data, position: (last.position ?? -1) + 1 });
  } else {
    if (!isId(id)) return QUESTION_GONE;
    const saved = await db.update(siteQuestion).set(parsed.data).where(eq(siteQuestion.id, id)).returning({ id: siteQuestion.id });
    if (saved.length === 0) return QUESTION_GONE;
  }
  refresh();
  return { ok: true };
}

export async function deleteQuestion(id: string): Promise<ActionResult> {
  await requirePlatformAdmin();
  if (!isId(id)) return QUESTION_GONE;
  await db.delete(siteQuestion).where(eq(siteQuestion.id, id));
  refresh();
  return { ok: true };
}

const categorySchema = z.object({
  name: z.string().trim().min(1, "Vul een naam in.").max(60, "Gebruik maximaal 60 tekens."),
  description: z.string().trim().max(200, "Gebruik maximaal 200 tekens."),
});
const CATEGORY_GONE = { ok: false as const, message: "Deze rubriek bestaat niet meer." };

export async function saveCategory(id: string | null, data: FormData): Promise<FormResult> {
  await requirePlatformAdmin();
  const parsed = categorySchema.safeParse({ name: data.get("name"), description: data.get("description") });
  if (!parsed.success) return invalid(parsed.error);
  const [current] = id === null ? [] : isId(id) ? await db.select({ kind: siteCategory.kind }).from(siteCategory).where(eq(siteCategory.id, id)) : [];
  if (id !== null && !current) return CATEGORY_GONE;
  const kind = current?.kind ?? (data.get("kind") === "question" ? "question" : "article");
  const same = and(eq(siteCategory.kind, kind), eq(siteCategory.locale, DEFAULT_LOCALE));
  if ((await db.$count(siteCategory, and(same, sql`lower(${siteCategory.name}) = lower(${parsed.data.name})`, id ? ne(siteCategory.id, id) : undefined))) > 0) return { ok: false, errors: { name: "Deze rubriek bestaat al." } };
  if (id) await db.update(siteCategory).set(parsed.data).where(eq(siteCategory.id, id));
  else {
    const [last] = await db.select({ position: max(siteCategory.position) }).from(siteCategory).where(same);
    await db.insert(siteCategory).values({ ...parsed.data, kind, position: (last.position ?? -1) + 1 });
  }
  refresh();
  return { ok: true };
}

export async function deleteCategory(id: string): Promise<ActionResult> {
  await requirePlatformAdmin();
  if (!isId(id)) return CATEGORY_GONE;
  await db.delete(siteCategory).where(eq(siteCategory.id, id));
  refresh();
  return { ok: true };
}
