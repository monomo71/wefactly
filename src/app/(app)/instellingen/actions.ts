"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { db } from "@/db";
import { numberSequence, organizationSettings } from "@/db/schema";
import { type FormResult, invalid, notAllowed } from "@/lib/form-result";
import { currentYear, sequenceKinds } from "@/lib/numbering";
import { canManageOrganization } from "@/lib/roles";
import { requireOrganization } from "@/lib/session";
import {
  checkDutchFields,
  countryCode,
  days,
  normalizeZipCode,
  optionalEmail,
  optionalIban,
  optionalText,
  optionalVatNumber,
  optionalWebsite,
} from "@/lib/validation";
import { vatRateValues } from "@/lib/vat";

type Values = Record<string, FormDataEntryValue>;

const companySchema = z
  .object({
    companyName: z.string().trim().min(2, "Vul je bedrijfsnaam in.").max(200, "Gebruik maximaal 200 tekens."),
    email: optionalEmail,
    phone: optionalText,
    mobile: optionalText,
    website: optionalWebsite,
    street: optionalText,
    zipCode: optionalText,
    city: optionalText,
    country: countryCode,
    cocNumber: optionalText,
    vatNumber: optionalVatNumber,
    iban: optionalIban,
    accountHolder: optionalText,
  })
  .superRefine(checkDutchFields)
  .transform(normalizeZipCode);

const vatSchema = z.object({
  defaultVatRate: z.enum(vatRateValues, "Kies een btw-tarief.").transform(Number),
  paymentTermDays: days(365),
  quoteValidDays: days(365),
});

async function saveSettings<Schema extends z.ZodType<Partial<typeof organizationSettings.$inferInsert>>>(schema: Schema, values: Values): Promise<FormResult> {
  const { organization } = await requireOrganization();
  if (!canManageOrganization(organization.role)) return notAllowed;
  const parsed = schema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error);

  await db
    .insert(organizationSettings)
    .values({ companyName: organization.name, ...parsed.data, organizationId: organization.id })
    .onConflictDoUpdate({ target: organizationSettings.organizationId, set: { ...parsed.data, updatedAt: new Date() } });
  revalidatePath("/instellingen", "layout");
  return { ok: true };
}

export async function saveCompany(values: Values) {
  return saveSettings(companySchema, values);
}

export async function saveVat(values: Values) {
  return saveSettings(vatSchema, values);
}

const sequenceSchema = z.object({
  prefix: z.string().trim().max(12, "Gebruik maximaal 12 tekens.").regex(/^[A-Za-z0-9/_-]*$/, "Gebruik letters, cijfers, - _ of /."),
  digits: z.coerce.number("Vul een getal in.").int("Vul een heel getal in.").min(1, "Vul 1 tot 8 in.").max(8, "Vul 1 tot 8 in."),
  nextNumber: z.coerce.number("Vul een getal in.").int("Vul een heel getal in.").min(1, "Vul 1 of hoger in.").max(99_999_999, "Dit nummer is te hoog."),
  includeYear: z.boolean(),
});

const numberingSchema = z.object(Object.fromEntries(sequenceKinds.map((kind) => [kind, sequenceSchema])));

export async function saveNumbering(values: Values): Promise<FormResult> {
  const { organization } = await requireOrganization();
  if (!canManageOrganization(organization.role)) return notAllowed;
  const parsed = numberingSchema.safeParse(
    Object.fromEntries(
      sequenceKinds.map((kind) => [
        kind,
        {
          prefix: values[`${kind}.prefix`],
          digits: values[`${kind}.digits`],
          nextNumber: values[`${kind}.nextNumber`],
          includeYear: `${kind}.includeYear` in values,
        },
      ]),
    ),
  );
  if (!parsed.success) return invalid(parsed.error);

  const year = currentYear();
  await db.transaction(async (tx) => {
    for (const kind of sequenceKinds) {
      const sequence = { ...parsed.data[kind], year };
      await tx
        .insert(numberSequence)
        .values({ organizationId: organization.id, kind, ...sequence })
        .onConflictDoUpdate({ target: [numberSequence.organizationId, numberSequence.kind], set: { ...sequence, updatedAt: new Date() } });
    }
  });
  revalidatePath("/instellingen", "layout");
  return { ok: true };
}
