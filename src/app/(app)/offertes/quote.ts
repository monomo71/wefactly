import { z } from "zod";

import { linesSchema, type LineValues, notesSchema } from "@/lib/document-lines";
import { optionalText } from "@/lib/validation";

export const quoteSchema = z
  .object({
    customerId: z.uuid("Kies een klant."),
    quoteDate: z.iso.date("Vul een datum in."),
    validUntil: z.iso.date("Vul een datum in."),
    reference: optionalText,
    notes: notesSchema,
    lines: linesSchema,
  })
  .refine((value) => value.validUntil >= value.quoteDate, { path: ["validUntil"], message: "Kies een datum na de offertedatum." });

export type QuoteValues = z.input<typeof quoteSchema>;

export type QuoteState = "draft" | "sent" | "accepted" | "declined";
export const quoteStatuses = {
  draft: "Concept",
  sent: "Verzonden",
  expired: "Verlopen",
  accepted: "Geaccepteerd",
  declined: "Afgewezen",
  invoiced: "Gefactureerd",
} as const;
export type QuoteStatus = keyof typeof quoteStatuses;

export function getQuoteStatus(quote: { status: QuoteState; validUntil: string; hasInvoice: boolean }, today: string): QuoteStatus {
  if (quote.hasInvoice) return "invoiced";
  return quote.status === "sent" && quote.validUntil < today ? "expired" : quote.status;
}

/** Welke stappen vanuit elke status mogen. */
export const quoteTransitions: Record<QuoteState, QuoteState[]> = {
  draft: ["sent"],
  sent: ["draft", "accepted", "declined"],
  accepted: ["sent"],
  declined: ["sent"],
};

/** Wat een nieuwe offerte overneemt van een bestaande. Datums en referentie horen bij de oude. */
export type QuoteCopy = Pick<QuoteValues, "customerId" | "notes" | "lines"> & { label: string };

export type Quote = {
  id: string;
  number: string;
  status: QuoteState;
  hasInvoice: boolean;
  customerId: string;
  customerName: string;
  quoteDate: string;
  validUntil: string;
  reference: string;
  notes: string;
  totalExcl: number;
  totalIncl: number;
  /** Datum van de laatste mail aan de klant. */
  mailedOn: string | null;
  /** Alleen gevuld bij een concept. */
  lines: LineValues[];
};
