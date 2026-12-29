import { z } from "zod";

import { type AmountLine, calculateTotals } from "@/lib/invoice";
import { calculatePrice, parseQuantity } from "@/lib/price";
import { days, optionalText } from "@/lib/validation";
import { vatRateValues } from "@/lib/vat";

const MAX_LINES = 200;
/** Grens van de database, in centen. */
const MAX_TOTAL = 99_999_999_999_999;

const lineSchema = z
  .object({
    productId: z.uuid().nullable(),
    description: z.string().trim().min(1, "Vul een omschrijving in.").max(5000, "Gebruik maximaal 5000 tekens."),
    quantity: z.string(),
    unit: z.string().trim().max(60, "Gebruik maximaal 60 tekens."),
    price: z.string(),
    priceBasis: z.enum(["excl", "incl"]),
    vatRate: z.enum(vatRateValues, "Kies een btw-tarief.").transform(Number),
  });

export type LineValues = z.input<typeof lineSchema>;

/** Rekent een ingevulde regel om naar hele getallen, of null als aantal of prijs nog niet klopt. */
export function toAmount(line: Pick<LineValues, "quantity" | "price" | "priceBasis" | "vatRate">): AmountLine | null {
  const vatRate = Number(line.vatRate);
  const quantity = parseQuantity(line.quantity);
  const price = calculatePrice(line.price, line.priceBasis, vatRate);
  if (quantity === null || !price) return null;
  return { quantity, priceExcl: price.excl, priceIncl: price.incl, priceBasis: line.priceBasis, vatRate };
}

export const invoiceSchema = z
  .object({
    customerId: z.uuid("Kies een klant."),
    invoiceDate: z.iso.date("Vul een datum in."),
    deliveryDate: z.union([z.literal("").transform(() => null), z.iso.date("Vul een geldige datum in.")]),
    paymentTermDays: days(365),
    reference: optionalText,
    notes: z.string().trim().max(5000, "Gebruik maximaal 5000 tekens."),
    lines: z.array(lineSchema).min(1, "Voeg minimaal één regel toe.").max(MAX_LINES, `Gebruik maximaal ${MAX_LINES} regels.`),
  });

export type InvoiceValues = z.input<typeof invoiceSchema>;

/** Controleert aantallen en prijzen, los van de andere velden zodat alle meldingen tegelijk verschijnen. */
export function checkAmounts(lines: LineValues[]) {
  const errors: Record<string, string> = {};
  const amounts: AmountLine[] = [];
  lines.forEach((line, index) => {
    const quantity = parseQuantity(line.quantity);
    if (quantity === null || quantity === 0 || Math.abs(quantity) > 10_000_000) errors[`lines.${index}.quantity`] = "Vul een aantal in, bijvoorbeeld 1,5.";
    const amount = toAmount({ ...line, quantity: "1" });
    if (!amount) errors[`lines.${index}.${line.priceBasis === "excl" ? "priceExcl" : "priceIncl"}`] = "Vul een prijs in, bijvoorbeeld 12,50.";
    if (amount && quantity) amounts.push({ ...amount, quantity });
  });
  const totals = calculateTotals(amounts);
  if (Math.abs(totals.incl) > MAX_TOTAL) errors.lines = "Het totaalbedrag is te hoog.";
  return { errors, amounts, totals };
}

export type InvoiceLine = LineValues;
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
  /** Alleen gevuld bij een concept. */
  lines: InvoiceLine[];
};

export type CustomerOption = { id: string; number: string; name: string; paymentTermDays: number | null };
export type ProductOption = {
  id: string;
  number: string;
  name: string;
  description: string;
  unit: string;
  price: string;
  priceBasis: "excl" | "incl";
  vatRate: number;
};
