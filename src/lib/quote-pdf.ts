import "server-only";

import { formatDate } from "@/lib/dates";
import { type DocumentContent, renderDocumentPdf } from "@/lib/document-pdf";
import type { QuoteDocumentData } from "@/lib/quote-data";

export function renderQuotePdf({ quote, lines, parties }: QuoteDocumentData) {
  const details: DocumentContent["details"] = [
    ["Offertenummer", quote.number],
    ["Offertedatum", formatDate(quote.quoteDate, "long")],
    ["Geldig tot en met", formatDate(quote.validUntil, "long")],
    ["Klantnummer", parties.customer.number],
  ];
  if (quote.reference) details.push(["Uw referentie", quote.reference]);

  return renderDocumentPdf({
    title: "Offerte",
    number: quote.number,
    subtitle: quote.status === "draft" ? "Concept" : undefined,
    parties,
    details,
    lines,
    totalLabel: "Totaal inclusief btw",
    notes: quote.notes,
    closing: `Deze offerte is geldig tot en met ${formatDate(quote.validUntil, "long")}. Akkoord? Laat het ons weten onder vermelding van ${quote.number}.`,
  });
}
