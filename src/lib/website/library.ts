import "server-only";

import { and, asc, desc, eq, isNotNull, type SQL, sql } from "drizzle-orm";
import type { PgColumn } from "drizzle-orm/pg-core";

import type { ArticleInfo } from "@/components/site/article-view";
import { db } from "@/db";
import { siteCategory, sitePage, siteQuestion } from "@/db/schema";
import { formatDate } from "@/lib/dates";

import { ARTICLES_SLUG, DEFAULT_LOCALE, pathOf, POSTS_SLUG, QUESTIONS_SLUG, type SiteContent, type SiteData, type SiteSearch } from "./shared";

/** Kennisbank, veelgestelde vragen en blog. */

const online = (kind: "article" | "post") => and(eq(sitePage.kind, kind), eq(sitePage.locale, DEFAULT_LOCALE), isNotNull(sitePage.published));

/** Alles wat online staat, voor de overzichten. */
export async function getLibrary(pageSlugs: string[]): Promise<Pick<SiteData, "categories" | "articles" | "posts" | "questions" | "publishedSlugs">> {
  const [categories, articles, posts, questions] = await Promise.all([
    db.select({ id: siteCategory.id, kind: siteCategory.kind, name: siteCategory.name, description: siteCategory.description }).from(siteCategory).where(eq(siteCategory.locale, DEFAULT_LOCALE)).orderBy(asc(siteCategory.position), asc(siteCategory.name)),
    db.select({ slug: sitePage.slug, title: sitePage.title, summary: sitePage.summary, categoryId: sitePage.categoryId }).from(sitePage).where(online("article")).orderBy(asc(sitePage.position), asc(sitePage.title)),
    db.select({ slug: sitePage.slug, title: sitePage.title, summary: sitePage.summary, cover: sitePage.cover, postedOn: sitePage.postedOn }).from(sitePage).where(online("post")).orderBy(desc(sitePage.postedOn), desc(sitePage.createdAt)),
    db.select({ id: siteQuestion.id, question: siteQuestion.question, answer: siteQuestion.answer, categoryId: siteQuestion.categoryId, moreHref: siteQuestion.moreHref }).from(siteQuestion).where(and(eq(siteQuestion.locale, DEFAULT_LOCALE), eq(siteQuestion.isPublished, true))).orderBy(asc(siteQuestion.position), asc(siteQuestion.question)),
  ]);
  return {
    categories,
    articles,
    posts: posts.map(({ postedOn, ...post }) => ({ ...post, dateLabel: postedOn ? formatDate(postedOn, "long") : "" })),
    questions: questions.map(({ moreHref, ...item }) => ({ ...item, more: { label: moreHref && "Lees meer", href: moreHref } })),
    // Een artikel is pas te zien als de kennisbank zelf online staat, en een bericht als de blog online staat.
    publishedSlugs: [
      ...pageSlugs,
      ...(pageSlugs.includes(ARTICLES_SLUG) ? articles.map((item) => pathOf("article", item.slug)) : []),
      ...(pageSlugs.includes(POSTS_SLUG) ? posts.map((item) => pathOf("post", item.slug)) : []),
    ],
  };
}

const readable = new Set(["title", "text", "body", "name", "question", "answer", "caption", "note"]);

/** De leesbare tekst van een pagina, zonder opmaak en instellingen. */
export function plainText(content: SiteContent) {
  const parts: string[] = [];
  const read = (value: unknown, key = "") => {
    if (typeof value === "string") {
      if (readable.has(key)) parts.push(value.replace(/<[^>]*>/g, " ").replace(/&[a-z#0-9]+;/g, " "));
    } else if (Array.isArray(value)) value.forEach((item) => read(item));
    else if (value && typeof value === "object") Object.entries(value).forEach(([name, item]) => read(item, name));
  };
  content.content.forEach((block) => read(block.props));
  return parts.join(" ").replace(/\s+/g, " ").trim();
}

const MAX_RESULTS = 20;
const weighted = (text: PgColumn, weight: "A" | "B" | "C") => sql`setweight(to_tsvector('dutch', ${text}), ${sql.raw(`'${weight}'`)})`;

/** Zoekt in artikelen en vragen die online staan. Een deel van een woord is genoeg. */
export async function searchLibrary(input: string, publishedSlugs: string[]): Promise<SiteSearch | null> {
  const query = input.trim().slice(0, 100);
  const words = query.toLowerCase().match(/[\p{L}\p{N}]+/gu)?.slice(0, 8);
  if (!words) return null;

  async function find(join: " & " | " | ") {
    const search = sql`to_tsquery('dutch', ${words!.map((word) => `${word}:*`).join(join)})`;
    const ranked = (document: SQL) => ({ rank: sql<number>`ts_rank(${document}, ${search})`, matches: sql`${document} @@ ${search}` });
    const article = ranked(sql`(${weighted(sitePage.title, "A")} || ${weighted(sitePage.summary, "B")} || ${weighted(sitePage.searchText, "C")})`);
    const question = ranked(sql`(${weighted(siteQuestion.question, "A")} || ${weighted(siteQuestion.answer, "C")})`);
    const [articles, questions] = await Promise.all([
      publishedSlugs.includes(ARTICLES_SLUG) ? db.select({ slug: sitePage.slug, title: sitePage.title, summary: sitePage.summary, rank: article.rank }).from(sitePage).where(and(online("article"), article.matches)).orderBy(desc(article.rank)).limit(MAX_RESULTS) : [],
      publishedSlugs.includes(QUESTIONS_SLUG)
        ? db.select({ id: siteQuestion.id, title: siteQuestion.question, summary: siteQuestion.answer, rank: question.rank }).from(siteQuestion).where(and(eq(siteQuestion.locale, DEFAULT_LOCALE), eq(siteQuestion.isPublished, true), question.matches)).orderBy(desc(question.rank)).limit(MAX_RESULTS)
        : [],
    ]);
    return [
      ...articles.map(({ slug, ...row }) => ({ ...row, kind: "article" as const, href: `/${pathOf("article", slug)}` })),
      ...questions.map(({ id, ...row }) => ({ ...row, kind: "question" as const, href: `/${QUESTIONS_SLUG}#vraag-${id}` })),
    ].toSorted((a, b) => b.rank - a.rank);
  }

  // Liefst alle woorden. Lukt dat niet, dan is één woord ook goed.
  const all = await find(" & ");
  const found = all.length > 0 || words.length === 1 ? all : await find(" | ");
  return { query, results: found.slice(0, MAX_RESULTS).map(({ kind, href, title, summary }) => ({ kind, href, title, summary })) };
}

type ArticleRow = Pick<typeof sitePage.$inferSelect, "id" | "kind" | "slug" | "title" | "summary" | "categoryId" | "cover" | "authorName" | "postedOn" | "publishedAt">;

const day = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Amsterdam" });

/** Wat er om de blokken van een artikel of bericht heen staat. Een gewone pagina heeft dat niet. */
export function articleInfo({ kind, postedOn, publishedAt, ...page }: ArticleRow): ArticleInfo | null {
  if (kind !== "article" && kind !== "post") return null;
  const { id, slug, title, summary, categoryId, cover, authorName } = page;
  return { id, kind, slug, title, summary, categoryId, cover, authorName, dateLabel: postedOn ? formatDate(postedOn, "long") : "", updatedLabel: publishedAt ? formatDate(day.format(publishedAt), "long") : "" };
}

/** Rubrieken voor Beheer, met hoeveel erin zit. */
export async function listCategories(kind?: "article" | "question") {
  return db
    .select({
      id: siteCategory.id,
      kind: siteCategory.kind,
      name: siteCategory.name,
      description: siteCategory.description,
      itemCount: sql<number>`((select count(*) from ${sitePage} where ${sitePage.categoryId} = ${siteCategory.id}) + (select count(*) from ${siteQuestion} where ${siteQuestion.categoryId} = ${siteCategory.id}))::int`,
    })
    .from(siteCategory)
    .where(and(eq(siteCategory.locale, DEFAULT_LOCALE), kind ? eq(siteCategory.kind, kind) : undefined))
    .orderBy(asc(siteCategory.kind), asc(siteCategory.position), asc(siteCategory.name));
}
export type CategoryRow = Awaited<ReturnType<typeof listCategories>>[number];
export const isCategory = async (kind: "article" | "question", id: string) => (await db.$count(siteCategory, and(eq(siteCategory.id, id), eq(siteCategory.kind, kind)))) > 0;

export async function listQuestions() {
  return db
    .select({ id: siteQuestion.id, question: siteQuestion.question, answer: siteQuestion.answer, moreHref: siteQuestion.moreHref, isPublished: siteQuestion.isPublished, categoryId: siteQuestion.categoryId, categoryName: siteCategory.name, helpedCount: siteQuestion.helpedCount, notHelpedCount: siteQuestion.notHelpedCount })
    .from(siteQuestion)
    .leftJoin(siteCategory, eq(siteCategory.id, siteQuestion.categoryId))
    .where(eq(siteQuestion.locale, DEFAULT_LOCALE))
    .orderBy(asc(siteCategory.position), asc(siteQuestion.position), asc(siteQuestion.question));
}
export type QuestionRow = Awaited<ReturnType<typeof listQuestions>>[number];

export type Movable = "article" | "question" | "category";

/** Zet iets één plek hoger of lager binnen zijn eigen rubriek. */
export async function moveItem(kind: Movable, id: string, step: 1 | -1) {
  return db.transaction(async (tx) => {
    // Eén verplaatsing tegelijk, anders raken de plekken door elkaar.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('site_position'))`);
    const rows =
      kind === "category"
        ? await tx.select({ id: siteCategory.id, group: siteCategory.kind }).from(siteCategory).where(eq(siteCategory.locale, DEFAULT_LOCALE)).orderBy(asc(siteCategory.position), asc(siteCategory.name))
        : kind === "question"
          ? await tx.select({ id: siteQuestion.id, group: siteQuestion.categoryId }).from(siteQuestion).where(eq(siteQuestion.locale, DEFAULT_LOCALE)).orderBy(asc(siteQuestion.position), asc(siteQuestion.question))
          : await tx.select({ id: sitePage.id, group: sitePage.categoryId }).from(sitePage).where(and(eq(sitePage.kind, "article"), eq(sitePage.locale, DEFAULT_LOCALE))).orderBy(asc(sitePage.position), asc(sitePage.title));
    const current = rows.find((row) => row.id === id);
    if (!current) return false;
    const siblings = rows.filter((row) => row.group === current.group).map((row) => row.id);
    const from = siblings.indexOf(id);
    const to = from + step;
    if (to < 0 || to >= siblings.length) return true;
    siblings.splice(to, 0, ...siblings.splice(from, 1));
    const table = kind === "category" ? siteCategory : kind === "question" ? siteQuestion : sitePage;
    for (const [position, item] of siblings.entries()) await tx.update(table).set({ position }).where(eq(table.id, item));
    return true;
  });
}
