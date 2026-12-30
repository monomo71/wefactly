import "server-only";

import { and, desc, eq, isNotNull, sql } from "drizzle-orm";
import type { PgColumn } from "drizzle-orm/pg-core";

import { db } from "@/db";
import { sitePage, sitePageVersion, siteQuestion, siteRedirect, siteSettings } from "@/db/schema";
import { formatMoment } from "@/lib/dates";

import { ARTICLES_SLUG, DEFAULT_LOCALE, type PageKind, pathOf, POSTS_SLUG, type SiteContent } from "./shared";

/** Adressen van de website: verhuizen, doorsturen en de lijst voor zoekmachines. */

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Een pagina krijgt een ander adres. Links in alle teksten gaan mee, ook in oude versies,
 * en wie het oude adres nog heeft wordt doorgestuurd.
 */
export async function moveAddress(tx: Transaction, page: { id: string; kind: PageKind; slug: string }, slug: string) {
  const from = pathOf(page.kind, page.slug);
  const to = pathOf(page.kind, slug);
  if (from === to) return;
  // Alleen het hele adres, ook met # of ? erachter. Een adres bestaat alleen uit letters, cijfers en streepjes.
  const pattern = `"/${from}(?=["\\\\#?])`;
  const moved = (column: PgColumn) => sql`regexp_replace(${column}::text, ${pattern}, ${`"/${to}`}, 'g')::jsonb`;
  const hasLink = (column: PgColumn) => sql`${column}::text ~ ${pattern}`;
  // Het nummer gaat omhoog, zodat een open editor de oude links niet terugzet.
  await tx.update(sitePage).set({ draft: moved(sitePage.draft), revision: sql`${sitePage.revision} + 1` }).where(hasLink(sitePage.draft));
  await tx.update(sitePage).set({ published: moved(sitePage.published) }).where(hasLink(sitePage.published));
  await tx.update(sitePageVersion).set({ content: moved(sitePageVersion.content) }).where(hasLink(sitePageVersion.content));
  await tx.update(siteQuestion).set({ moreHref: sql`regexp_replace(${siteQuestion.moreHref}, ${`^/${from}(?=$|[#?])`}, ${`/${to}`})` });
  await tx.delete(siteRedirect).where(and(eq(siteRedirect.pageId, page.id), eq(siteRedirect.path, to)));
  // Een adres dat nooit online stond, heeft ook niemand bewaard.
  if ((await tx.$count(sitePageVersion, eq(sitePageVersion.pageId, page.id))) === 0) return;
  await tx.insert(siteRedirect).values({ path: from, pageId: page.id }).onConflictDoUpdate({ target: [siteRedirect.locale, siteRedirect.path], set: { pageId: page.id, createdAt: new Date() } });
}

/** Waar een oud adres nu staat. */
export async function findMoved(path: string) {
  const [page] = await db
    .select({ kind: sitePage.kind, slug: sitePage.slug })
    .from(siteRedirect)
    .innerJoin(sitePage, eq(sitePage.id, siteRedirect.pageId))
    .where(and(eq(siteRedirect.locale, DEFAULT_LOCALE), eq(siteRedirect.path, path)));
  return page ?? null;
}

export async function listRedirects() {
  const rows = await db
    .select({ id: siteRedirect.id, path: siteRedirect.path, createdAt: siteRedirect.createdAt, kind: sitePage.kind, slug: sitePage.slug, title: sitePage.title })
    .from(siteRedirect)
    .innerJoin(sitePage, eq(sitePage.id, siteRedirect.pageId))
    .where(eq(siteRedirect.locale, DEFAULT_LOCALE))
    .orderBy(desc(siteRedirect.createdAt));
  return rows.map(({ createdAt, kind, slug, ...row }) => ({ ...row, target: pathOf(kind, slug), movedAt: createdAt.getTime(), movedLabel: formatMoment(createdAt) }));
}
export type RedirectRow = Awaited<ReturnType<typeof listRedirects>>[number];

/** Alles wat zoekmachines mogen vinden. */
export async function listFindablePages() {
  const rows = await db
    .select({ kind: sitePage.kind, slug: sitePage.slug, publishedAt: sitePage.publishedAt })
    .from(sitePage)
    .where(and(eq(sitePage.locale, DEFAULT_LOCALE), eq(sitePage.isHidden, false), isNotNull(sitePage.published)));
  const hasOverview = (kind: PageKind) => rows.some((row) => row.kind === "page" && row.slug === (kind === "article" ? ARTICLES_SLUG : POSTS_SLUG));
  return rows
    .filter((row) => row.kind === "page" || ((row.kind === "article" || row.kind === "post") && hasOverview(row.kind)))
    .map((row) => ({ path: pathOf(row.kind, row.slug), changedAt: row.publishedAt ?? undefined }))
    .toSorted((a, b) => a.path.localeCompare(b.path));
}

export type SearchSettings = Pick<typeof siteSettings.$inferSelect, "allowsAiTraining" | "googleCode" | "bingCode">;
export async function getSearchSettings(): Promise<SearchSettings> {
  const [settings] = await db.select({ allowsAiTraining: siteSettings.allowsAiTraining, googleCode: siteSettings.googleCode, bingCode: siteSettings.bingCode }).from(siteSettings);
  return settings ?? { allowsAiTraining: true, googleCode: "", bingCode: "" };
}
export const saveSearchSettings = (values: SearchSettings) => db.insert(siteSettings).values({ id: 1, ...values }).onConflictDoUpdate({ target: siteSettings.id, set: values });

/** Hoeveel afbeeldingen in een pagina geen beschrijving hebben, per pagina. */
export async function countMissingAlt() {
  const rows = await db.select({ id: sitePage.id, draft: sitePage.draft }).from(sitePage).where(eq(sitePage.locale, DEFAULT_LOCALE));
  return new Map(rows.map(({ id, draft }) => [id, missingAlt(draft)]));
}

function missingAlt(content: SiteContent) {
  let count = 0;
  const read = (value: unknown) => {
    if (!value || typeof value !== "object") return;
    if ("alt" in value && "width" in value && "id" in value && value.id && !String(value.alt).trim()) count += 1;
    Object.values(value).forEach(read);
  };
  content.content.forEach((block) => read(block.props));
  return count;
}
