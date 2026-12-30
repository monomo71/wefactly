import { z } from "zod";

import { linesSchema, type LineValues, notesSchema } from "@/lib/document-lines";
import { days, optionalText } from "@/lib/validation";

export const invoiceSchema = z
  .object({
    customerId: z.uuid("Kies een klant."),
    invoiceDate: z.iso.date("Vul een datum in."),
    deliveryDate: z.union([z.literal("").transform(() => null), z.iso.date("Vul een geldige datum in.")]),
    paymentTermDays: days(365),
    reference: optionalText,
    notes: notesSchema,
    lines: linesSchema,
  });

export type InvoiceValues = z.input<typeof invoiceSchema>;

/** Wat een nieuwe factuur overneemt van een bestaande. Datums en referentie horen bij de oude. */
export type InvoiceCopy = Pick<InvoiceValues, "customerId" | "notes" | "lines"> & { paymentTermDays: number; label: string };

export type Invoice = {
  id: string;
  status: "draft" | "final";
  number: string | null;
  customerId: string;
  customerName: string;
  creditsInvoiceId: string | null;
  invoiceDate: string;
  deliveryDate: string | null;
  paymentTermDays: number;
  dueDate: string;
  reference: string;
  notes: string;
  totalExcl: number;
  totalIncl: number;
  settledOn: string | null;
  settledBy: "payment" | "credit" | null;
  /** Datum van de laatste mail aan de klant. */
  mailedOn: string | null;
  /** Alleen gevuld bij een concept. */
  lines: LineValues[];
};
