"use server";

import { revalidatePath } from "next/cache";
import { and, eq, ne } from "drizzle-orm";
import sharp from "sharp";
import { z } from "zod";

import { db } from "@/db";
import { siteImage, sitePage } from "@/db/schema";
import type { ActionResult } from "@/lib/action-result";
import { type FormResult, invalid, type SaveResult } from "@/lib/form-result";
import { IMAGE_ERROR } from "@/lib/image-rules";
import { readImage, storeImage } from "@/lib/images";
import { requirePlatformAdmin } from "@/lib/session";
import { pageTemplates, type TemplateId } from "@/lib/website/defaults";
import { DEFAULT_LOCALE, isReservedSlug, type SiteContent, toSlug } from "@/lib/website/shared";
import { getSitePage, listSiteImages, listVersions, publishPage, readContent, restoreVersion, saveDraft, setSiteEnabled } from "@/lib/website/store";

const GONE = { ok: false as const, message: "Deze pagina bestaat niet meer." };
const refresh = () => revalidatePath("/", "layout");

const slugSchema = z.string().trim().toLowerCase().max(80, "Gebruik maximaal 80 tekens.").regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Gebruik alleen letters, cijfers en streepjes.").refine((slug) => !isReservedSlug(slug), "Dit adres gebruikt weFactly zelf al.");
const settingsSchema = z.object({
  title: z.string().trim().min(1, "Vul een naam in.").max(100, "Gebruik maximaal 100 tekens."),
  slug: slugSchema,
  seoTitle: z.string().trim().max(120, "Gebruik maximaal 120 tekens."),
  seoDescription: z.string().trim().max(300, "Gebruik maximaal 300 tekens."),
  isHidden: z.boolean(),
});

const slugTaken = async (slug: string, exceptId?: string) => (await db.$count(sitePage, and(eq(sitePage.kind, "page"), eq(sitePage.locale, DEFAULT_LOCALE), eq(sitePage.slug, slug), exceptId ? ne(sitePage.id, exceptId) : undefined))) > 0;
const TAKEN: FormResult = { ok: false, errors: { slug: "Er is al een pagina met dit adres." } };

/** Zet de website aan of uit. Aan kan pas als de homepage is gepubliceerd. */
export async function toggleSite(isEnabled: boolean): Promise<ActionResult> {
  await requirePlatformAdmin();
  if (isEnabled) {
    const [home] = await db.select({ published: sitePage.publishedAt }).from(sitePage).where(and(eq(sitePage.kind, "page"), eq(sitePage.locale, DEFAULT_LOCALE), eq(sitePage.slug, "")));
    if (!home?.published) return { ok: false, message: "Publiceer eerst de homepage." };
  }
  await setSiteEnabled(isEnabled === true);
  refresh();
  return { ok: true };
}

/** Nieuwe pagina vanuit een voorbeeld, of als kopie van een andere pagina. */
export async function createPage(data: FormData): Promise<SaveResult> {
  await requirePlatformAdmin();
  const title = String(data.get("title") ?? "");
  const parsed = settingsSchema.pick({ title: true, slug: true }).safeParse({ title, slug: String(data.get("slug") || toSlug(title)) });
  if (!parsed.success) return invalid(parsed.error) as SaveResult;
  if (await slugTaken(parsed.data.slug)) return TAKEN as SaveResult;
  const copyOf = data.get("copyOf");
  const template = String(data.get("template"));
  const source = typeof copyOf === "string" && copyOf ? (await getSitePage(copyOf))?.draft : Object.hasOwn(pageTemplates, template) ? pageTemplates[template as TemplateId].content : undefined;
  if (!source) return { ok: false, message: "Kies waarmee je wilt beginnen." };
  const [page] = await db.insert(sitePage).values({ ...parsed.data, draft: source }).onConflictDoNothing().returning({ id: sitePage.id });
  if (!page) return TAKEN as SaveResult;
  revalidatePath("/beheer/website");
  return { ok: true, id: page.id };
}

export async function savePageSettings(id: string, data: FormData): Promise<FormResult> {
  await requirePlatformAdmin();
  const page = await getSitePage(String(id));
  if (!page || page.kind !== "page") return GONE;
  const values = { title: data.get("title"), slug: data.get("slug"), seoTitle: data.get("seoTitle"), seoDescription: data.get("seoDescription"), isHidden: data.has("isHidden") };
  // Het adres van de homepage ligt vast.
  const parsed = page.slug === "" ? settingsSchema.omit({ slug: true }).safeParse(values) : settingsSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error);
  if ("slug" in parsed.data && (await slugTaken(parsed.data.slug as string, page.id))) return TAKEN;
  await db.update(sitePage).set(parsed.data).where(eq(sitePage.id, page.id));
  refresh();
  return { ok: true };
}

/** Haalt een pagina van de website. Het concept blijft staan. */
export async function unpublishPage(id: string): Promise<ActionResult> {
  await requirePlatformAdmin();
  const page = await getSitePage(String(id));
  if (!page || page.kind !== "page") return GONE;
  if (page.slug === "") return { ok: false, message: "Zonder homepage is er geen website. Zet de website uit als hij niet te zien mag zijn." };
  await db.update(sitePage).set({ published: null, publishedAt: null }).where(eq(sitePage.id, page.id));
  refresh();
  return { ok: true };
}

export async function deletePage(id: string): Promise<ActionResult> {
  await requirePlatformAdmin();
  const page = await getSitePage(String(id));
  if (!page || page.kind !== "page" || page.slug === "") return GONE;
  await db.delete(sitePage).where(eq(sitePage.id, page.id));
  refresh();
  return { ok: true };
}

export async function loadVersions(id: string) {
  await requirePlatformAdmin();
  return z.uuid().safeParse(id).success ? listVersions(id) : [];
}

export async function restorePage(id: string, versionId: string): Promise<ActionResult> {
  await requirePlatformAdmin();
  if (!z.object({ id: z.uuid(), versionId: z.uuid() }).safeParse({ id, versionId }).success || !(await restoreVersion(id, versionId))) return GONE;
  revalidatePath("/beheer/website");
  return { ok: true };
}

export type DraftResult = { ok: true; revision: number } | { ok: false; message: string };

/** Bewaart het concept uit de editor, en zet het bij `publish` meteen online. */
export async function storeDraft(id: string, revision: number, content: SiteContent, publish: boolean): Promise<DraftResult> {
  const { user } = await requirePlatformAdmin();
  const page = await getSitePage(String(id));
  if (!page) return GONE;
  const valid = readContent(content, page.kind);
  if (!valid) return { ok: false, message: "Deze inhoud kan weFactly niet opslaan. Maak je laatste wijziging ongedaan." };
  const next = await saveDraft(page.id, Number(revision), valid);
  if (next === null) return { ok: false, message: "Deze pagina is intussen ergens anders gewijzigd. Vernieuw de pagina om verder te gaan." };
  if (publish && !(await publishPage(page.id, next, user.name))) return { ok: false, message: "Publiceren lukte niet. Vernieuw de pagina en probeer het opnieuw." };
  if (publish) refresh();
  return { ok: true, revision: next };
}

export async function loadImages() {
  await requirePlatformAdmin();
  return listSiteImages();
}

export type UploadResult = { ok: true; image: { id: string; width: number; height: number } } | { ok: false; message: string };

export async function uploadImage(data: FormData): Promise<UploadResult> {
  await requirePlatformAdmin();
  const file = data.get("image");
  const id = file instanceof File && file.size > 0 ? await storeImage("website", file) : null;
  if (!id || !(file instanceof File)) return { ok: false, message: IMAGE_ERROR };
  const { width, height } = await sharp(await readImage("website", id, "groot")).metadata();
  await db.insert(siteImage).values({ id, name: file.name.slice(0, 200), width, height });
  return { ok: true, image: { id, width, height } };
}
