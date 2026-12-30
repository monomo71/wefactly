"use server";

import { revalidatePath } from "next/cache";
import { and, eq, max, ne } from "drizzle-orm";
import sharp from "sharp";
import { z } from "zod";

import { db } from "@/db";
import { siteImage, sitePage } from "@/db/schema";
import type { ActionResult } from "@/lib/action-result";
import { type FormResult, invalid, type SaveResult } from "@/lib/form-result";
import { IMAGE_ERROR } from "@/lib/image-rules";
import { readImage, storeImage } from "@/lib/images";
import { requirePlatformAdmin } from "@/lib/session";
import { moveAddress } from "@/lib/website/addresses";
import { libraryTemplates, pageTemplates, type TemplateId } from "@/lib/website/defaults";
import { DEFAULT_LOCALE, isFixedSlug, isReservedSlug, type PageKind, type SiteContent, type SitePicture, toSlug } from "@/lib/website/shared";
import { isCategory, type Movable, moveItem } from "@/lib/website/library";
import { getSitePage, listSiteImages, listVersions, publishPage, readContent, restoreVersion, saveDraft, setSiteEnabled } from "@/lib/website/store";

const GONE = { ok: false as const, message: "Deze pagina bestaat niet meer." };
const refresh = () => revalidatePath("/", "layout");

const kindSchema = z.enum(["page", "article", "post"]);
const baseSlugSchema = z.string().trim().toLowerCase().max(80, "Gebruik maximaal 80 tekens.").regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Gebruik alleen letters, cijfers en streepjes.");
const slugSchema = baseSlugSchema.refine((slug) => !isReservedSlug(slug), "Dit adres gebruikt weFactly zelf al.");
const settingsSchema = z.object({
  title: z.string().trim().min(1, "Vul een naam in.").max(100, "Gebruik maximaal 100 tekens."),
  slug: slugSchema,
  seoTitle: z.string().trim().max(120, "Gebruik maximaal 120 tekens."),
  seoDescription: z.string().trim().max(300, "Gebruik maximaal 300 tekens."),
  isHidden: z.boolean(),
});

/** Artikelen en berichten hebben een eigen map, dus daar mag elk adres. */
const schemaFor = (kind: PageKind) => (kind === "page" ? settingsSchema : settingsSchema.extend({ slug: baseSlugSchema }));
const librarySchema = z.object({
  summary: z.string().trim().max(300, "Gebruik maximaal 300 tekens."),
  authorName: z.string().trim().max(100, "Gebruik maximaal 100 tekens."),
  postedOn: z.iso.date("Kies een geldige datum.").nullable(),
  categoryId: z.uuid().nullable(),
});

const slugTaken = async (kind: PageKind, slug: string, exceptId?: string) => (await db.$count(sitePage, and(eq(sitePage.kind, kind), eq(sitePage.locale, DEFAULT_LOCALE), eq(sitePage.slug, slug), exceptId ? ne(sitePage.id, exceptId) : undefined))) > 0;
const TAKEN: FormResult = { ok: false, errors: { slug: "Dit adres is al in gebruik." } };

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
  const kind = kindSchema.catch("page").parse(data.get("kind"));
  const parsed = schemaFor(kind).pick({ title: true, slug: true }).safeParse({ title, slug: String(data.get("slug") || toSlug(title)) });
  if (!parsed.success) return invalid(parsed.error) as SaveResult;
  if (await slugTaken(kind, parsed.data.slug)) return TAKEN as SaveResult;
  const copyOf = data.get("copyOf");
  const template = String(data.get("template"));
  const original = typeof copyOf === "string" && copyOf ? await getSitePage(copyOf) : null;
  const source = original ? (original.kind === kind ? original.draft : undefined) : kind !== "page" ? libraryTemplates[kind] : Object.hasOwn(pageTemplates, template) ? pageTemplates[template as TemplateId].content : undefined;
  if (!source) return { ok: false, message: "Kies waarmee je wilt beginnen." };
  const chosen = original ? original.categoryId : String(data.get("categoryId") ?? "");
  const categoryId = kind === "article" && chosen && z.uuid().safeParse(chosen).success && (await isCategory("article", chosen)) ? chosen : null;
  const copied = original ? { summary: original.summary, cover: original.cover, authorName: original.authorName } : {};
  const [last] = await db.select({ position: max(sitePage.position) }).from(sitePage).where(eq(sitePage.kind, kind));
  const [page] = await db.insert(sitePage).values({ ...parsed.data, ...copied, kind, categoryId, position: (last.position ?? -1) + 1, draft: source }).onConflictDoNothing().returning({ id: sitePage.id });
  if (!page) return TAKEN as SaveResult;
  revalidatePath("/beheer/website");
  return { ok: true, id: page.id };
}

export async function savePageSettings(id: string, data: FormData): Promise<FormResult> {
  await requirePlatformAdmin();
  const page = await getSitePage(String(id));
  if (!page || page.kind === "frame") return GONE;
  const values = { title: data.get("title"), slug: data.get("slug"), seoTitle: data.get("seoTitle"), seoDescription: data.get("seoDescription"), isHidden: data.has("isHidden") };
  // Het adres van de homepage, kennisbank, vragen en blog ligt vast.
  const parsed = page.kind === "page" && isFixedSlug(page.slug) ? settingsSchema.omit({ slug: true }).safeParse(values) : schemaFor(page.kind).safeParse(values);
  if (!parsed.success) return invalid(parsed.error);
  if ("slug" in parsed.data && (await slugTaken(page.kind, parsed.data.slug as string, page.id))) return TAKEN;
  let extra: Partial<typeof sitePage.$inferInsert> = {};
  if (page.kind !== "page") {
    const library = librarySchema.safeParse({ summary: data.get("summary") ?? "", authorName: data.get("authorName") ?? "", // Een bericht dat online staat, houdt altijd een datum.
      postedOn: data.get("postedOn") || (page.published ? page.postedOn : null), categoryId: data.get("categoryId") || null });
    if (!library.success) return invalid(library.error);
    if (library.data.categoryId && !(await isCategory("article", library.data.categoryId))) return { ok: false, errors: { categoryId: "Deze rubriek bestaat niet meer." } };
    extra = page.kind === "article" ? { summary: library.data.summary, categoryId: library.data.categoryId } : { summary: library.data.summary, authorName: library.data.authorName, postedOn: library.data.postedOn };
  }
  if (page.kind === "post") {
    const cover = await readPicture(data, "cover", page.cover);
    if (cover === undefined) return { ok: false, errors: { cover: IMAGE_ERROR } };
    extra.cover = cover;
  }
  const shareImage = await readPicture(data, "shareImage", page.shareImage);
  if (shareImage === undefined) return { ok: false, errors: { shareImage: IMAGE_ERROR } };
  await db.transaction(async (tx) => {
    if ("slug" in parsed.data) await moveAddress(tx, page, parsed.data.slug as string);
    await tx.update(sitePage).set({ ...parsed.data, ...extra, shareImage }).where(eq(sitePage.id, page.id));
  });
  refresh();
  return { ok: true };
}

/** De gekozen afbeelding uit een formulier met zijn beschrijving, of undefined als het geen goede afbeelding is. */
async function readPicture(data: FormData, name: string, current: SitePicture | null) {
  const alt = String(data.get(`${name}Alt`) ?? "").trim().slice(0, 200);
  const file = data.get(name);
  if (file instanceof File && file.size > 0) {
    const uploaded = await storeSiteImage(file);
    return uploaded ? { ...uploaded, alt } : undefined;
  }
  return data.has(`${name}Removed`) || !current ? null : { ...current, alt };
}

/** Haalt een pagina van de website. Het concept blijft staan. */
export async function unpublishPage(id: string): Promise<ActionResult> {
  await requirePlatformAdmin();
  const page = await getSitePage(String(id));
  if (!page || page.kind === "frame") return GONE;
  if (page.kind === "page" && page.slug === "") return { ok: false, message: "Zonder homepage is er geen website. Zet de website uit als hij niet te zien mag zijn." };
  await db.update(sitePage).set({ published: null, publishedAt: null }).where(eq(sitePage.id, page.id));
  refresh();
  return { ok: true };
}

export async function deletePage(id: string): Promise<ActionResult> {
  await requirePlatformAdmin();
  const page = await getSitePage(String(id));
  if (!page || page.kind === "frame" || (page.kind === "page" && isFixedSlug(page.slug))) return GONE;
  await db.delete(sitePage).where(eq(sitePage.id, page.id));
  refresh();
  return { ok: true };
}

/** Zet de concepten van deze pagina's online. */
export async function publishPages(ids: string[]): Promise<ActionResult> {
  const { user } = await requirePlatformAdmin();
  const parsed = z.array(z.uuid()).min(1).max(500).safeParse(ids);
  if (!parsed.success) return GONE;
  let failed = 0;
  for (const id of parsed.data) {
    const page = await getSitePage(id);
    if (!page || !(await publishPage(id, page.revision, user.name))) failed += 1;
  }
  refresh();
  return failed === 0 ? { ok: true } : { ok: false, message: failed === parsed.data.length ? "Publiceren lukte niet. Vernieuw de pagina en probeer het opnieuw." : `Bij ${failed} lukte het niet. Vernieuw de pagina en probeer het opnieuw.` };
}

export async function movePosition(kind: Movable, id: string, step: 1 | -1): Promise<ActionResult> {
  await requirePlatformAdmin();
  const parsed = z.object({ kind: z.enum(["article", "question", "category"]), id: z.uuid(), step: z.union([z.literal(1), z.literal(-1)]) }).safeParse({ kind, id, step });
  if (!parsed.success || !(await moveItem(parsed.data.kind, parsed.data.id, parsed.data.step))) return { ok: false, message: "Dit bestaat niet meer. Vernieuw de pagina." };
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

/** Bewaart een afbeelding voor de website, of geeft null als het geen goede afbeelding is. */
async function storeSiteImage(file: File) {
  const id = await storeImage("website", file);
  if (!id) return null;
  const { width, height } = await sharp(await readImage("website", id, "groot")).metadata();
  await db.insert(siteImage).values({ id, name: file.name.slice(0, 200), width, height });
  return { id, width, height };
}

export type UploadResult = { ok: true; image: { id: string; width: number; height: number } } | { ok: false; message: string };

export async function uploadImage(data: FormData): Promise<UploadResult> {
  await requirePlatformAdmin();
  const file = data.get("image");
  const image = file instanceof File && file.size > 0 ? await storeSiteImage(file) : null;
  return image ? { ok: true, image } : { ok: false, message: IMAGE_ERROR };
}
