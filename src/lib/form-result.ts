import type { z } from "zod";

export type FieldErrors = Record<string, string>;
export type FormResult = { ok: true } | { ok: false; message?: string; errors?: FieldErrors };

/** Eerste fout per veld. Velden in een lijst krijgen een pad, bijvoorbeeld "contacts.0.name". */
export function invalid(error: z.ZodError): FormResult {
  const errors: FieldErrors = {};
  for (const issue of error.issues) errors[issue.path.join(".")] ??= issue.message;
  return { ok: false, errors };
}

export const notAllowed: FormResult = { ok: false, message: "Alleen een eigenaar of beheerder kan dit aanpassen." };
