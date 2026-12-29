import { z } from "zod";

import { countries } from "@/lib/countries";

/** Velden die op meer plekken voorkomen. Een leeg veld mag altijd; opmaak wordt gelijkgetrokken. */

const compact = (value: string) => value.replace(/[\s.-]/g, "").toUpperCase();

function hasValidIbanChecksum(iban: string) {
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(iban)) return false;
  const digits = (iban.slice(4) + iban.slice(0, 4)).replace(/[A-Z]/g, (letter) => String(letter.charCodeAt(0) - 55));
  let remainder = 0;
  for (const digit of digits) remainder = (remainder * 10 + Number(digit)) % 97;
  return remainder === 1;
}

export const optionalText = z.string().trim().max(200, "Gebruik maximaal 200 tekens.");
export const optionalEmail = z.string().trim().pipe(z.union([z.literal(""), z.email("Vul een geldig e-mailadres in.")]));
export const optionalWebsite = z
  .string()
  .trim()
  .transform((value) => (value && !/^https?:\/\//i.test(value) ? `https://${value}` : value))
  .pipe(z.union([z.literal(""), z.url({ protocol: /^https?$/, hostname: z.regexes.domain, error: "Vul een geldig webadres in." })]));
export const optionalIban = z
  .string()
  .transform(compact)
  .refine((value) => value === "" || hasValidIbanChecksum(value), "Dit IBAN klopt niet.");
export const optionalVatNumber = z
  .string()
  .transform(compact)
  .refine((value) => value === "" || /^[A-Z]{2}[A-Z0-9+*]{2,12}$/.test(value), "Begin met de landcode, bijvoorbeeld NL123456789B01.");
export const countryCode = z.enum(countries.map((country) => country.value), "Kies een land.");

export function days(max: number) {
  return z.coerce.number("Vul een aantal dagen in.").int("Vul hele dagen in.").min(0, "Vul 0 of meer in.").max(max, `Vul maximaal ${max} in.`);
}

type AddressFields = { country: string; zipCode: string; cocNumber: string };

/** Nederlandse regels voor postcode en KVK-nummer. Andere landen worden niet gecontroleerd. */
export function checkDutchFields(value: AddressFields, context: z.core.$RefinementCtx) {
  if (value.country !== "NL") return;
  if (value.zipCode && !/^[1-9]\d{3} ?[A-Z]{2}$/i.test(value.zipCode)) {
    context.addIssue({ code: "custom", path: ["zipCode"], message: "Vul een postcode in als 1234 AB." });
  }
  if (value.cocNumber && !/^\d{8}$/.test(value.cocNumber)) {
    context.addIssue({ code: "custom", path: ["cocNumber"], message: "Een KVK-nummer heeft 8 cijfers." });
  }
}

export function normalizeZipCode<Value extends AddressFields>(value: Value): Value {
  if (value.country !== "NL" || !value.zipCode) return value;
  const zipCode = value.zipCode.replace(/\s/g, "").toUpperCase();
  return { ...value, zipCode: `${zipCode.slice(0, 4)} ${zipCode.slice(4)}` };
}
