import { z } from "zod";

import { pdfResponse } from "@/lib/document-pdf";
import { getQuoteDocument } from "@/lib/quote-data";
import { renderQuotePdf } from "@/lib/quote-pdf";
import { requireOrganization } from "@/lib/session";

export async function GET(_request: Request, { params }: { params: Promise<{ quoteId: string }> }) {
  const { organization } = await requireOrganization();
  const quoteId = z.uuid().safeParse((await params).quoteId);
  const data = quoteId.success ? await getQuoteDocument(organization, quoteId.data) : null;
  if (!data) return new Response("Deze offerte bestaat niet.", { status: 404 });

  return pdfResponse(await renderQuotePdf(data), data.quote.number);
}
