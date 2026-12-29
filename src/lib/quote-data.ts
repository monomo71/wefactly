import "server-only";

import { and, asc, eq } from "drizzle-orm";

import { db } from "@/db";
import { quote, quoteLine } from "@/db/schema";
import { getCurrentParties } from "@/lib/document-data";

/** Alles wat op de pdf komt, of null als de offerte niet bij deze organisatie hoort. */
export async function getQuoteDocument(organization: { id: string; name: string }, quoteId: string) {
  const [found] = await db
    .select()
    .from(quote)
    .where(and(eq(quote.id, quoteId), eq(quote.organizationId, organization.id)));
  if (!found) return null;

  const [lines, parties] = await Promise.all([
    db
      .select()
      .from(quoteLine)
      .where(and(eq(quoteLine.quoteId, found.id), eq(quoteLine.organizationId, organization.id)))
      .orderBy(asc(quoteLine.position)),
    found.parties ?? getCurrentParties(db, organization, found.customerId),
  ]);
  return { quote: found, lines, parties };
}

export type QuoteDocumentData = NonNullable<Awaited<ReturnType<typeof getQuoteDocument>>>;
