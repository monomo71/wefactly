import { z } from "zod";

import { fieldErrors, type FieldErrors } from "@/lib/form-result";
import { type AmountLine, calculateTotals, type InvoiceTotals } from "@/lib/invoice";
import { calculatePrice, parseQuantity } from "@/lib/price";
import { vatRateValues } from "@/lib/vat";

/** Regels van een offerte of factuur, zoals ze in het formulier staan. */

const MAX_LINES = 200;
/** Samen. Een document van honderden pagina's houdt de server te lang bezig. */
const MAX_TEXT = 100_000;
const MAX_TEXT_ROWS = 2000;
/** Grens van de database, in centen. */
const MAX_TOTAL = 99_999_999_999_999;

const lineSchema = z.object({
  productId: z.uuid().nullable(),
  description: z.string().trim().min(1, "Vul een omschrijving in.").max(5000, "Gebruik maximaal 5000 tekens."),
  quantity: z.string(),
  unit: z.string().trim().max(60, "Gebruik maximaal 60 tekens."),
  price: z.string(),
  priceBasis: z.enum(["excl", "incl"]),
  vatRate: z.enum(vatRateValues, "Kies een btw-tarief.").transform(Number),
});

export const linesSchema = z
  .array(lineSchema).min(1, "Voeg minimaal één regel toe.").max(MAX_LINES, `Gebruik maximaal ${MAX_LINES} regels.`)
  .refine((lines) => lines.reduce((total, line) => total + line.description.length, 0) <= MAX_TEXT && lines.reduce((total, line) => total + line.description.split("\n").length, 0) <= MAX_TEXT_ROWS, "Alle omschrijvingen samen zijn te lang voor één document. Maak ze korter of verdeel ze.");
export const notesSchema = z.string().trim().max(5000, "Gebruik maximaal 5000 tekens.");

export type LineValues = z.input<typeof lineSchema>;
export type ParsedLine = z.output<typeof lineSchema>;

/** Rekent een ingevulde regel om naar hele getallen, of null als aantal of prijs nog niet klopt. */
export function toAmount(line: Pick<LineValues, "quantity" | "price" | "priceBasis" | "vatRate">): AmountLine | null {
  const vatRate = Number(line.vatRate);
  const quantity = parseQuantity(line.quantity);
  const price = calculatePrice(line.price, line.priceBasis, vatRate);
  if (quantity === null || !price) return null;
  return { quantity, priceExcl: price.excl, priceIncl: price.incl, priceBasis: line.priceBasis, vatRate };
}

function checkAmounts(lines: LineValues[]) {
  const errors: FieldErrors = {};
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

type Parsed<Output> =
  | { ok: true; data: Output; amounts: AmountLine[]; totals: InvoiceTotals }
  | { ok: false; message?: string; errors?: FieldErrors };

/** Controleert het hele formulier, zodat alle meldingen in één keer verschijnen. */
export function parseDocument<Output extends { lines: ParsedLine[] }>(schema: z.ZodType<Output>, values: { lines: LineValues[] }): Parsed<Output> {
  const parsed = schema.safeParse(values);
  let checked: ReturnType<typeof checkAmounts>;
  try {
    checked = checkAmounts(values.lines);
  } catch {
    // Alleen mogelijk als de opbouw zelf niet klopt, dus niet vanuit het formulier.
    return { ok: false, message: "De regels konden niet worden gelezen." };
  }
  const errors = { ...(parsed.success ? {} : fieldErrors(parsed.error)), ...checked.errors };
  if (!parsed.success || Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, data: parsed.data, amounts: checked.amounts, totals: checked.totals };
}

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
export type DocumentOptions = { customers: CustomerOption[]; products: ProductOption[]; units: string[] };
