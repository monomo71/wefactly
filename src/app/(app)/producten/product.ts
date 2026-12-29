import { z } from "zod";

import { fieldErrors, type FieldErrors } from "@/lib/form-result";
import { calculatePrice, priceDecimals } from "@/lib/price";
import { vatRateValues } from "@/lib/vat";

const productSchema = z.object({
  name: z.string().trim().min(2, "Vul een productnaam in.").max(200, "Gebruik maximaal 200 tekens."),
  description: z.string().trim().max(5000, "Gebruik maximaal 5000 tekens."),
  groupId: z.union([z.literal("").transform(() => null), z.uuid("Kies een productgroep.")]),
  unitId: z.union([z.literal("").transform(() => null), z.uuid("Kies een eenheid.")]),
  priceBasis: z.enum(["excl", "incl"]),
  vatRate: z.enum(vatRateValues, "Kies een btw-tarief.").transform(Number),
  maxQuantity: z.union([
    z.literal("").transform(() => null),
    z.coerce.number("Vul een aantal in.").int("Vul een heel getal in.").min(1, "Vul 1 of meer in.").max(1_000_000, "Vul maximaal 1.000.000 in."),
  ]),
});

/** Controleert het formulier. Alleen de ingevulde prijs telt; de andere wordt hier opnieuw berekend. */
export function parseProduct(data: FormData) {
  const parsed = productSchema.safeParse(Object.fromEntries(data));
  const basis = data.get("priceBasis") === "incl" ? "incl" : "excl";
  const field = basis === "incl" ? "priceIncl" : "priceExcl";
  // Een onjuist btw-tarief geeft al een eigen melding, dus reken dan alleen de prijs na.
  const price = calculatePrice(String(data.get(field) ?? ""), basis, parsed.success ? parsed.data.vatRate : 0);

  if (parsed.success && price) {
    return {
      ok: true as const,
      fields: { ...parsed.data, priceExcl: (price.excl / 10_000).toFixed(4), priceIncl: (price.incl / 100).toFixed(2) },
    };
  }
  const errors: FieldErrors = parsed.success ? {} : fieldErrors(parsed.error);
  if (!price) errors[field] = `Vul een prijs in, bijvoorbeeld 12,50 (maximaal ${priceDecimals(basis)} decimalen).`;
  return { ok: false as const, errors };
}

export type ProductGroup = { id: string; name: string };
export type ProductUnit = { id: string; name: string };
export type Product = {
  id: string;
  number: string;
  name: string;
  description: string;
  groupId: string | null;
  unitId: string | null;
  priceExcl: number;
  priceIncl: number;
  priceBasis: "excl" | "incl";
  vatRate: number;
  maxQuantity: number | null;
  imageId: string | null;
};

export function imageUrl(imageId: string, size: "groot" | "klein") {
  return `/api/productafbeeldingen/${imageId}?formaat=${size}`;
}
