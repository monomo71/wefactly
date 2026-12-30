"use server";

import { revalidatePath } from "next/cache";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import { invoice, numberSequence, organizationSettings, quote, reminderSettings } from "@/db/schema";
import { refused } from "@/lib/access";
import { type FormResult, invalid, notAllowed } from "@/lib/form-result";
import { IMAGE_ERROR } from "@/lib/image-rules";
import { deleteImage, storeImage } from "@/lib/images";
import { type LogoSize, logoSizes } from "@/lib/invoice";
import { getMailAccount } from "@/lib/mail/account";
import { currentYear, sequenceKinds } from "@/lib/numbering";
import { parsePrice } from "@/lib/price";
import { canManageOrganization } from "@/lib/roles";
import { requireOrganization } from "@/lib/session";
import { getSettings } from "@/lib/settings";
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
    logoSize: z.enum(Object.keys(logoSizes) as [LogoSize, ...LogoSize[]], "Kies een grootte."),
  })
  .superRefine(checkDutchFields)
  .transform(normalizeZipCode);

const vatSchema = z.object({
  defaultVatRate: z.enum(vatRateValues, "Kies een btw-tarief.").transform(Number),
  paymentTermDays: days(365),
  quoteValidDays: days(365),
});

async function saveSettings<Schema extends z.ZodType<Partial<typeof organizationSettings.$inferInsert>>>(schema: Schema, values: Values, extra: { logoId?: string | null } = {}): Promise<FormResult> {
  const { organization } = await requireOrganization();
  if (organization.restriction) return refused(organization.restriction);
  if (!canManageOrganization(organization.role)) return notAllowed;
  const parsed = schema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error);

  await db
    .insert(organizationSettings)
    .values({ companyName: organization.name, ...parsed.data, ...extra, organizationId: organization.id })
    .onConflictDoUpdate({ target: organizationSettings.organizationId, set: { ...parsed.data, ...extra, updatedAt: new Date() } });
  revalidatePath("/instellingen", "layout");
  return { ok: true };
}

export async function saveCompany(values: Values): Promise<FormResult> {
  const { logo, logoRemoved, ...fields } = values;
  const hasUpload = logo instanceof File && logo.size > 0;
  if (!hasUpload && !logoRemoved) return saveSettings(companySchema, fields);

  const { organization } = await requireOrganization();
  if (organization.restriction) return refused(organization.restriction);
  if (!canManageOrganization(organization.role)) return notAllowed;
  const { logoId: oldLogoId } = await getSettings(organization);
  const logoId = hasUpload ? await storeImage("logo", logo) : null;
  if (hasUpload && !logoId) return { ok: false, errors: { logo: IMAGE_ERROR } };

  const result = await saveSettings(companySchema, fields, { logoId });
  const unused = result.ok ? oldLogoId : logoId;
  if (unused && !(await isLogoInUse(organization.id, unused))) await deleteImage("logo", unused);
  return result;
}

/** Een definitieve factuur of verstuurde offerte houdt het logo van toen, dus dat bestand moet blijven. */
async function isLogoInUse(organizationId: string, logoId: string) {
  const [invoices, quotes] = await Promise.all([
    db.$count(invoice, and(eq(invoice.organizationId, organizationId), sql`${invoice.parties}->'company'->>'logoId' = ${logoId}`)),
    db.$count(quote, and(eq(quote.organizationId, organizationId), sql`${quote.parties}->'company'->>'logoId' = ${logoId}`)),
  ]);
  return invoices + quotes > 0;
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
  if (organization.restriction) return refused(organization.restriction);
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

const stepDays = z.union([z.literal("").transform(() => null), days(365)]);
const cost = z.string().transform((value, context) => {
  const amount = value.trim() === "" ? 0 : parsePrice(value, 2);
  if (amount !== null) return amount / 10_000;
  context.addIssue({ code: "custom", message: "Vul een bedrag in, bijvoorbeeld 15,00." });
  return z.NEVER;
});
const stepFields = ["reminder1Days", "reminder2Days", "notice1Days", "notice2Days"] as const;
const reminderSchema = z
  .object({
    automatic: z.string().optional().transform(Boolean),
    sendHour: z.coerce.number().int().min(0).max(23),
    reminder1Days: stepDays,
    reminder2Days: stepDays,
    notice1Days: stepDays,
    notice2Days: stepDays,
    reminder2Costs: cost,
    notice1Costs: cost,
    notice2Costs: cost,
    quotesAutomatic: z.string().optional().transform(Boolean),
    quoteDaysBefore: days(60),
  })
  .superRefine((value, context) => {
    let previous = 0;
    for (const field of stepFields) {
      const current = value[field];
      if (current === null) continue;
      if (current <= previous) context.addIssue({ code: "custom", path: [field], message: previous === 0 ? "Vul 1 of meer in." : `Vul meer dan ${previous} in, want de vorige stap gaat na ${previous} dagen.` });
      previous = Math.max(previous, current);
    }
  });

export async function saveReminders(values: Values): Promise<FormResult> {
  const { organization } = await requireOrganization();
  if (organization.restriction) return refused(organization.restriction);
  if (!canManageOrganization(organization.role)) return notAllowed;
  const parsed = reminderSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error);
  if ((parsed.data.automatic || parsed.data.quotesAutomatic) && !(await getMailAccount(organization.id))) {
    return { ok: false, message: "Stel eerst bij Instellingen > E-mail in waarmee je mail verstuurt. Daarna kun je automatisch versturen aanzetten." };
  }
  await db
    .insert(reminderSettings)
    .values({ ...parsed.data, organizationId: organization.id })
    .onConflictDoUpdate({ target: reminderSettings.organizationId, set: { ...parsed.data, updatedAt: new Date() } });
  revalidatePath("/", "layout");
  return { ok: true };
}
