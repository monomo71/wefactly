import { z } from "zod";

import { linesSchema, type LineValues, notesSchema } from "@/lib/document-lines";
import { parsePrice } from "@/lib/price";
import type { CustomerKind, SentReminder } from "@/lib/reminders";
import { days, optionalText } from "@/lib/validation";

export const invoiceSchema = z
  .object({
    customerId: z.uuid("Kies een klant."),
    invoiceDate: z.iso.date("Vul een datum in."),
    deliveryDate: z.union([z.literal("").transform(() => null), z.iso.date("Vul een geldige datum in.")]),
    paymentTermDays: days(365),
    depositPercent: z.union([
      z.literal("").transform(() => null),
      z.coerce.number("Vul een percentage in.").int("Vul een heel percentage in.").min(1, "Vul 1 tot en met 99 in.").max(99, "Vul 1 tot en met 99 in."),
    ]),
    depositTermDays: z.union([z.literal("").transform(() => null), days(365)]),
    reference: optionalText,
    notes: notesSchema,
    lines: linesSchema,
  })
  .superRefine((value, context) => {
    if (value.depositPercent === null) return;
    if (value.depositTermDays === null) context.addIssue({ code: "custom", path: ["depositTermDays"], message: "Vul een aantal dagen in." });
    else if (value.depositTermDays > value.paymentTermDays) context.addIssue({ code: "custom", path: ["depositTermDays"], message: "Dit mag niet langer zijn dan de betaaltermijn." });
  });

export type InvoiceValues = z.input<typeof invoiceSchema>;

/** Wat een nieuwe factuur overneemt van een bestaande. Datums en referentie horen bij de oude. */
export type InvoiceCopy = Pick<InvoiceValues, "customerId" | "notes" | "lines"> & { paymentTermDays: number; depositPercent: number | null; depositTermDays: number | null; label: string };

export const paymentMethods = { bank: "Bank", card: "Pin", cash: "Contant", other: "Anders" } as const;
export type PaymentMethod = keyof typeof paymentMethods;
/** Ook wat je niet zelf kiest: online betalingen boekt weFactly. */
export const paymentLabels = { ...paymentMethods, online: "Online" } as const;
export const paymentSchema = z.object({
  amount: z.string().transform((value, context) => {
    const amount = parsePrice(value, 2);
    if (amount) return amount / 100;
    context.addIssue({ code: "custom", message: "Vul een bedrag in, bijvoorbeeld 121,00." });
    return z.NEVER;
  }),
  paidOn: z.iso.date("Vul een datum in."),
  method: z.enum(Object.keys(paymentMethods) as [PaymentMethod, ...PaymentMethod[]], "Kies een betaalwijze."),
});

export type Payment = { id: string; amount: number; costs: number; paidOn: string; method: keyof typeof paymentLabels; createdByName: string; /** Echt online betaald. Terugdraaien gaat dan via de betaaldienst. */ isLocked: boolean };
export type Reminder = SentReminder & { id: string; costs: number; isAutomatic: boolean; createdByName: string };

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
  depositPercent: number | null;
  depositTermDays: number | null;
  depositDueDate: string | null;
  depositAmount: number | null;
  reference: string;
  notes: string;
  totalExcl: number;
  totalIncl: number;
  /** Ontvangen of verrekend. Negatief bij een creditfactuur. */
  paidTotal: number;
  /** De nieuwste eerst, zonder verrekeningen. */
  payments: Payment[];
  /** Herinneringen en aanmaningen, de nieuwste eerst. */
  reminders: Reminder[];
  /** Aanmaningskosten die nog niet zijn betaald. */
  openCosts: number;
  inCollection: boolean;
  customerKind: CustomerKind;
  settledOn: string | null;
  settledBy: "payment" | "credit" | null;
  /** Datum van de laatste mail aan de klant. */
  mailedOn: string | null;
  /** Alleen gevuld bij een concept. */
  lines: LineValues[];
};
