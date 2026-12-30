import "server-only";

import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import { newsletter } from "@/db/schema";
import { formatMoment } from "@/lib/dates";
import type { SiteContent } from "@/lib/website/shared";

/** Nieuwsbrieven bewaren. Versturen aan iedereen komt bij de mailings. */

const subjectOf = (content: SiteContent) => String(content.root.props?.subject ?? "").trim() || "Zonder onderwerp";

export async function listNewsletters() {
  const rows = await db.select({ id: newsletter.id, content: newsletter.content, savedAt: newsletter.savedAt }).from(newsletter).orderBy(desc(newsletter.savedAt));
  return rows.map(({ id, content, savedAt }) => ({ id, subject: subjectOf(content), savedAt: savedAt.getTime(), savedLabel: formatMoment(savedAt) }));
}
export type NewsletterRow = Awaited<ReturnType<typeof listNewsletters>>[number];

export async function getNewsletter(id: string) {
  if (!z.uuid().safeParse(id).success) return null;
  const [found] = await db.select().from(newsletter).where(eq(newsletter.id, id));
  return found ? { ...found, subject: subjectOf(found.content) } : null;
}

export async function createNewsletter(content: SiteContent) {
  const [created] = await db.insert(newsletter).values({ content }).returning({ id: newsletter.id });
  return created.id;
}

/** Geeft het nieuwe nummer, of null als iemand anders intussen heeft opgeslagen. */
export async function saveNewsletter(id: string, revision: number, content: SiteContent) {
  const [saved] = await db.update(newsletter).set({ content, revision: revision + 1, savedAt: new Date() }).where(and(eq(newsletter.id, id), eq(newsletter.revision, revision))).returning({ revision: newsletter.revision });
  return saved?.revision ?? null;
}

export const deleteNewsletter = (id: string) => db.delete(newsletter).where(eq(newsletter.id, id));
