import "server-only";

import { and, asc, eq } from "drizzle-orm";
import { cache } from "react";

import { db } from "@/db";
import { billingSettings, member, organization, siteSettings } from "@/db/schema";
import { countries } from "@/lib/countries";
import { getSettings } from "@/lib/settings";

import type { SiteCompany } from "./shared";

/** Het bedrijf achter de website. De gegevens zelf staan bij Instellingen > Bedrijf, zodat ze maar op één plek te wijzigen zijn. */

async function findCompany() {
  const [settings] = await db.select({ companyId: siteSettings.companyId, legalName: siteSettings.legalName }).from(siteSettings);
  const [seller] = settings?.companyId ? [] : await db.select({ id: billingSettings.sellerId }).from(billingSettings);
  return { id: settings?.companyId ?? seller?.id ?? "", legalName: settings?.legalName ?? "" };
}

export const getSiteCompany = cache(async (): Promise<SiteCompany | null> => {
  const { id, legalName } = await findCompany();
  if (!id) return null;
  const [found] = await db.select({ id: organization.id, name: organization.name }).from(organization).where(eq(organization.id, id));
  if (!found) return null;
  const settings = await getSettings(found);
  const { street, zipCode, city, email, phone, mobile, cocNumber, vatNumber, iban, accountHolder } = settings;
  return {
    name: settings.companyName || found.name,
    legalName,
    street,
    zipCode,
    city,
    country: countries.find((item) => item.value === settings.country)?.label ?? settings.country,
    email,
    phone: phone || mobile,
    cocNumber,
    vatNumber,
    iban,
    accountHolder,
  };
});

/** Bedrijven waar deze beheerder zelf bij hoort. */
export const listOwnCompanies = (userId: string) =>
  db.select({ value: organization.id, label: organization.name }).from(member).innerJoin(organization, eq(organization.id, member.organizationId)).where(eq(member.userId, userId)).orderBy(asc(organization.name));

export async function getCompanyChoice() {
  const [choice, company] = await Promise.all([findCompany(), getSiteCompany()]);
  const missing = company ? ([["street", "straat"], ["zipCode", "postcode"], ["city", "plaats"], ["phone", "telefoonnummer"], ["email", "e-mailadres"], ["cocNumber", "KVK-nummer"], ["vatNumber", "btw-nummer"], ["iban", "IBAN"]] as const).filter(([key]) => !company[key]).map(([, label]) => label) : [];
  return { ...choice, missing };
}

/** Geeft false als de beheerder niet bij dit bedrijf hoort. */
export async function saveSiteCompany(userId: string, companyId: string, legalName: string) {
  if ((await db.$count(member, and(eq(member.organizationId, companyId), eq(member.userId, userId)))) === 0) return false;
  await db.insert(siteSettings).values({ id: 1, companyId, legalName }).onConflictDoUpdate({ target: siteSettings.id, set: { companyId, legalName } });
  return true;
}
