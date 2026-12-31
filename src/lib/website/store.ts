import "server-only";

import { and, asc, desc, eq, inArray, isNotNull, isNull, notInArray, sql } from "drizzle-orm";
import { cache } from "react";
import { z } from "zod";

import { isBlockType } from "@/components/site/blocks";
import { db } from "@/db";
import { siteCategory, siteImage, sitePage, sitePageVersion, siteQuestion, siteSettings } from "@/db/schema";
import { formatMoment, today } from "@/lib/dates";
import { appUrl, getMailAccount } from "@/lib/mail/account";
import { addonModules } from "@/lib/modules";
import { isNewsletterOpen } from "@/lib/newsletter";
import { getPlanSettings, listPlans } from "@/lib/plans";

import { readReleases } from "./changelog";
import { getSiteCompany } from "./company";
import type { Trackers } from "./cookies";
import { firstPages, frameTemplate, STARTER_VERSION } from "./defaults";
import { sharePath } from "./findability";
import { getLibrary, plainText } from "./library";
import { ARTICLES_SLUG, DEFAULT_LOCALE, fillIn, type PageKind, pathOf, POSTS_SLUG, type SiteContent, type SiteData, type Words } from "./shared";
import { starterArticles, starterCategories, starterPosts, starterQuestions } from "./starters";

/** Lezen en opslaan van de openbare website. */

const KEEP_VERSIONS = 30;
const MAX_CONTENT_BYTES = 1_000_000;

export const isSiteEnabled = cache(async () => (await db.select().from(siteSettings))[0]?.isEnabled ?? false);
export const setSiteEnabled = (isEnabled: boolean) => db.insert(siteSettings).values({ id: 1, isEnabled }).onConflictDoUpdate({ target: siteSettings.id, set: { isEnabled } });

/** Vanaf dit nummer hoort de kennisbank bij de startpagina's. */
const LIBRARY_SINCE = 3;

/** De eerste rubrieken, artikelen, berichten en vragen. */
async function addLibrary(tx: Parameters<Parameters<typeof db.transaction>[0]>[0]) {
  await tx.insert(siteCategory).values(starterCategories.map((category, position) => ({ ...category, position }))).onConflictDoNothing();
  const categories = await tx.select().from(siteCategory).where(eq(siteCategory.locale, DEFAULT_LOCALE));
  const categoryId = (kind: "article" | "question", name: string) => categories.find((item) => item.kind === kind && item.name === name)?.id;
  await tx
    .insert(sitePage)
    .values([
      ...starterArticles.map(({ category, content, ...article }, position) => ({ ...article, kind: "article" as const, categoryId: categoryId("article", category), position, draft: content })),
      ...starterPosts.map(({ content, ...post }) => ({ ...post, kind: "post" as const, draft: content })),
    ])
    .onConflictDoNothing();
  if ((await tx.$count(siteQuestion)) === 0) await tx.insert(siteQuestion).values(starterQuestions.map(({ category, ...question }, position) => ({ ...question, categoryId: categoryId("question", category), position })));
}

/**
 * Zet de startpagina's klaar, ook als een nieuwe versie van weFactly er meer heeft. Een verwijderde pagina komt niet terug.
 * Startpagina's die nog nooit zijn bewerkt of gepubliceerd, krijgen de nieuwste tekst.
 */
export async function ensureWebsite() {
  const [settings] = await db.select().from(siteSettings);
  const from = settings?.starterVersion ?? 0;
  if (from >= STARTER_VERSION) return;
  const starters = [{ kind: "frame" as const, slug: "", title: "Menu en onderkant", since: 1, content: frameTemplate }, ...firstPages.map((page) => ({ kind: "page" as const, ...page }))];
  await db.transaction(async (tx) => {
    for (const { since, content, ...page } of starters) {
      if (since > from) await tx.insert(sitePage).values({ ...page, draft: content }).onConflictDoNothing();
      await tx
        .update(sitePage)
        .set({ draft: content })
        .where(and(eq(sitePage.kind, page.kind), eq(sitePage.locale, DEFAULT_LOCALE), eq(sitePage.slug, page.slug), eq(sitePage.revision, 1), isNull(sitePage.published)));
    }
    if (from < LIBRARY_SINCE) await addLibrary(tx);
    await tx.insert(siteSettings).values({ id: 1, starterVersion: STARTER_VERSION }).onConflictDoUpdate({ target: siteSettings.id, set: { starterVersion: STARTER_VERSION } });
  });
}

/** Diensten die bezoekers meten, na toestemming. */
export async function getTrackers(): Promise<Trackers> {
  const [settings] = await db.select({ analytics: siteSettings.analyticsId, ads: siteSettings.adsId, meta: siteSettings.metaId }).from(siteSettings);
  return settings ?? { analytics: "", ads: "", meta: "" };
}
export async function saveTrackers({ analytics, ads, meta }: Trackers) {
  const values = { analyticsId: analytics, adsId: ads, metaId: meta };
  await db.insert(siteSettings).values({ id: 1, ...values }).onConflictDoUpdate({ target: siteSettings.id, set: values });
}

const getPlans = cache(listPlans);

/** Waarden voor de vaste woorden, zoals `[prijs]`. */
export const getWords = cache(async (): Promise<Words> => {
  const [plans, company] = await Promise.all([getPlans(), getSiteCompany()]);
  return {
    yearPrice: Math.round(plans.find((plan) => plan.kind === "basic")!.yearPrice / 100),
    freeLimit: plans.find((plan) => plan.kind === "free")?.invoiceLimit ?? 0,
    year: Number(today().slice(0, 4)),
    company,
  };
});

/** Wat Beheer nodig heeft om te laten zien hoe een pagina in Google staat. */
export const getSiteInfo = async () => ({ words: await getWords(), host: new URL(appUrl()).host });

/** Alles wat blokken zelf ophalen. */
export const getSiteData = cache(async (): Promise<SiteData> => {
  const [plans, words, settings, releases, hasNewsletter, mailAccount, trackers, published] = await Promise.all([
    getPlans(),
    getWords(),
    getPlanSettings(),
    readReleases(),
    isNewsletterOpen(),
    getMailAccount(null),
    getTrackers(),
    db.select({ slug: sitePage.slug }).from(sitePage).where(and(eq(sitePage.kind, "page"), eq(sitePage.locale, DEFAULT_LOCALE), isNotNull(sitePage.published))),
  ]);
  const library = await getLibrary(published.map((row) => row.slug));
  const card = <Card extends { title: string; summary: string }>(item: Card) => ({ ...item, title: fillIn(item.title, words), summary: fillIn(item.summary, words) });
  return {
    ...library,
    ...words,
    articles: library.articles.map(card),
    posts: library.posts.map(card),
    questions: library.questions.map((item) => ({ ...item, question: fillIn(item.question, words), answer: fillIn(item.answer, words) })),
    search: null,
    hasNewsletter,
    hasContactForm: mailAccount !== null && !!words.company?.email,
    trackers,
    // Een bundel heeft zijn eigen uitleg nodig en krijgt later een eigen blok.
    plans: plans.filter((plan) => plan.isPublic && (plan.kind === "free" || plan.kind === "basic")).map(({ id, name, description, yearPrice, invoiceLimit }) => ({ id, name, description, yearPrice, invoiceLimit })),
    surcharges: { quarterPercent: settings.quarterPercent, quarterCosts: settings.quarterCosts, monthPercent: settings.monthPercent, monthCosts: settings.monthCosts },
    modules: addonModules.map(({ key, name, description }) => ({ key, name, description })),
    releases,
  };
});

/** Wat een bezoeker op dit adres ziet, of null als de website uit staat of de pagina er niet is. */
export const getPublishedPage = cache(async (slug: string, kind: Exclude<PageKind, "frame"> = "page") => {
  if (!(await isSiteEnabled())) return null;
  // Zonder overzicht zijn de artikelen en berichten ook niet te zien.
  if (kind !== "page" && !(await getPublishedPage(kind === "article" ? ARTICLES_SLUG : POSTS_SLUG))) return null;
  const [page] = await db
    .select({
      id: sitePage.id,
      kind: sitePage.kind,
      slug: sitePage.slug,
      title: sitePage.title,
      seoTitle: sitePage.seoTitle,
      seoDescription: sitePage.seoDescription,
      isHidden: sitePage.isHidden,
      shareImage: sitePage.shareImage,
      summary: sitePage.summary,
      categoryId: sitePage.categoryId,
      cover: sitePage.cover,
      authorName: sitePage.authorName,
      postedOn: sitePage.postedOn,
      publishedAt: sitePage.publishedAt,
      content: sitePage.published,
    })
    .from(sitePage)
    .where(and(eq(sitePage.kind, kind), eq(sitePage.locale, DEFAULT_LOCALE), eq(sitePage.slug, slug)));
  return page?.content ? { ...page, content: page.content } : null;
});

export const isPageOnline = async (slug: string) => (await db.$count(sitePage, and(eq(sitePage.kind, "page"), eq(sitePage.locale, DEFAULT_LOCALE), eq(sitePage.slug, slug), isNotNull(sitePage.published)))) > 0;

/** Menu en onderkant. Zonder publicatie gelden de standaardteksten. */
export async function getFrame(isDraft = false): Promise<SiteContent> {
  const [frame] = await db.select({ draft: sitePage.draft, published: sitePage.published }).from(sitePage).where(and(eq(sitePage.kind, "frame"), eq(sitePage.locale, DEFAULT_LOCALE)));
  return (isDraft ? frame?.draft : frame?.published) ?? frameTemplate;
}

export async function listSitePages(...kinds: PageKind[]) {
  const rows = await db
    .select({
      id: sitePage.id,
      kind: sitePage.kind,
      slug: sitePage.slug,
      title: sitePage.title,
      seoTitle: sitePage.seoTitle,
      seoDescription: sitePage.seoDescription,
      isHidden: sitePage.isHidden,
      isPublished: sql<boolean>`${sitePage.published} is not null`,
      hasChanges: sql<boolean>`${sitePage.published} is not null and ${sitePage.draft} <> ${sitePage.published}`,
      draftSavedAt: sitePage.draftSavedAt,
      categoryId: sitePage.categoryId,
      categoryName: siteCategory.name,
      summary: sitePage.summary,
      shareImage: sitePage.shareImage,
      cover: sitePage.cover,
      coverId: sql<string | null>`${sitePage.cover}->>'id'`,
      coverAlt: sql<string | null>`${sitePage.cover}->>'alt'`,
      authorName: sitePage.authorName,
      postedOn: sitePage.postedOn,
      helpedCount: sitePage.helpedCount,
      notHelpedCount: sitePage.notHelpedCount,
    })
    .from(sitePage)
    .leftJoin(siteCategory, eq(siteCategory.id, sitePage.categoryId))
    .where(and(eq(sitePage.locale, DEFAULT_LOCALE), inArray(sitePage.kind, kinds)))
    .orderBy(asc(siteCategory.position), desc(sitePage.postedOn), asc(sitePage.position), asc(sitePage.slug));
  const words = await getWords();
  return rows.map(({ draftSavedAt, cover, ...row }) => ({ ...row, sharePath: sharePath({ ...row, cover }, words), path: pathOf(row.kind, row.slug), savedAt: draftSavedAt.getTime(), savedLabel: formatMoment(draftSavedAt) }));
}
export type SitePageRow = Awaited<ReturnType<typeof listSitePages>>[number];

export async function getSitePage(id: string) {
  if (!z.uuid().safeParse(id).success) return null;
  return (await db.select().from(sitePage).where(eq(sitePage.id, id)))[0] ?? null;
}

const contentSchema = z.object({
  root: z.object({ props: z.record(z.string(), z.unknown()).optional() }),
  content: z.array(z.object({ type: z.string().refine(isBlockType), props: z.looseObject({ id: z.string().min(1).max(100) }) })).max(100),
});

/** De beperkingen van de editor gelden alleen op het scherm, dus hier wordt de vorm nog eens gecontroleerd. */
export function readContent(value: unknown, kind: PageKind): SiteContent | null {
  if (JSON.stringify(value ?? null).length > MAX_CONTENT_BYTES) return null;
  const parsed = contentSchema.safeParse(value);
  if (!parsed.success) return null;
  const types = parsed.data.content.map((block) => block.type);
  const isFrameBlock = (type: string) => type === "SiteHeader" || type === "SiteFooter";
  if (kind === "frame" ? types.join() !== "SiteHeader,SiteFooter" : types.some(isFrameBlock)) return null;
  return { version: 1, root: { props: parsed.data.root.props }, content: parsed.data.content };
}

/** Bewaart het concept. Geeft het nieuwe nummer, of null als iemand anders intussen heeft opgeslagen. */
export async function saveDraft(id: string, revision: number, content: SiteContent) {
  const [saved] = await db
    .update(sitePage)
    .set({ draft: content, revision: revision + 1, draftSavedAt: new Date() })
    .where(and(eq(sitePage.id, id), eq(sitePage.revision, revision)))
    .returning({ revision: sitePage.revision });
  return saved?.revision ?? null;
}

/** Zet het concept online en bewaart het als versie. */
export async function publishPage(id: string, revision: number, publishedByName: string) {
  return db.transaction(async (tx) => {
    const [page] = await tx.select({ draft: sitePage.draft }).from(sitePage).where(and(eq(sitePage.id, id), eq(sitePage.revision, revision))).for("update");
    if (!page) return false;
    await tx.update(sitePage).set({ published: page.draft, publishedAt: new Date(), searchText: plainText(page.draft), postedOn: sql`case when ${sitePage.kind} = 'post' then coalesce(${sitePage.postedOn}, ${today()}::date) end` }).where(eq(sitePage.id, id));
    await tx.insert(sitePageVersion).values({ pageId: id, content: page.draft, publishedByName });
    const kept = tx.select({ id: sitePageVersion.id }).from(sitePageVersion).where(eq(sitePageVersion.pageId, id)).orderBy(desc(sitePageVersion.createdAt)).limit(KEEP_VERSIONS);
    await tx.delete(sitePageVersion).where(and(eq(sitePageVersion.pageId, id), notInArray(sitePageVersion.id, kept)));
    return true;
  });
}

export async function listVersions(pageId: string) {
  const rows = await db.select({ id: sitePageVersion.id, name: sitePageVersion.publishedByName, createdAt: sitePageVersion.createdAt }).from(sitePageVersion).where(eq(sitePageVersion.pageId, pageId)).orderBy(desc(sitePageVersion.createdAt));
  return rows.map(({ createdAt, ...row }) => ({ ...row, label: formatMoment(createdAt) }));
}

/** Zet een oude versie terug als concept. De website verandert pas na publiceren. */
export async function restoreVersion(pageId: string, versionId: string) {
  const [version] = await db.select({ content: sitePageVersion.content }).from(sitePageVersion).where(and(eq(sitePageVersion.id, versionId), eq(sitePageVersion.pageId, pageId)));
  if (!version) return false;
  await db.update(sitePage).set({ draft: version.content, revision: sql`${sitePage.revision} + 1`, draftSavedAt: new Date() }).where(eq(sitePage.id, pageId));
  return true;
}

export const listSiteImages = () => db.select({ id: siteImage.id, name: siteImage.name, width: siteImage.width, height: siteImage.height }).from(siteImage).orderBy(desc(siteImage.createdAt)).limit(200);
