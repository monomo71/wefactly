import type { z } from "zod";

export type FieldErrors = Record<string, string>;
/** Na opslaan van een offerte of factuur is ook bekend welke het is. */
export type SaveResult = { ok: true; id: string } | Extract<FormResult, { ok: false }>;
export type FormResult = { ok: true } | { ok: false; message?: string; errors?: FieldErrors };

/** Eerste fout per veld. Velden in een lijst krijgen een pad, bijvoorbeeld "contacts.0.name". */
export function fieldErrors(error: z.ZodError): FieldErrors {
  const errors: FieldErrors = {};
  for (const issue of error.issues) errors[issue.path.join(".")] ??= issue.message;
  return errors;
}

export function invalid(error: z.ZodError): FormResult {
  return { ok: false, errors: fieldErrors(error) };
}

/** Haalt meldingen weg van velden die intussen zijn gewijzigd. */
export function withoutErrors(result: FormResult, start: string): FormResult {
  if (result.ok || !result.errors) return result;
  return { ...result, errors: Object.fromEntries(Object.entries(result.errors).filter(([field]) => !field.startsWith(start))) };
}

export const notAllowed: FormResult = { ok: false, message: "Alleen een eigenaar of beheerder kan dit aanpassen." };
