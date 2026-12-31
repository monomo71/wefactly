import type { Metadata } from "next";

import { requirePlatformAdmin } from "@/lib/session";
import { getCompanyChoice, listOwnCompanies } from "@/lib/website/company";

import { CompanyForm } from "./company-form";

export const metadata: Metadata = { title: "Bedrijfsgegevens" };

export default async function WebsiteCompanyPage() {
  const { user } = await requirePlatformAdmin();
  const [{ id, legalName, missing }, companies] = await Promise.all([getCompanyChoice(), listOwnCompanies(user.id)]);
  return <CompanyForm key={`${id} ${legalName}`} companyId={id} legalName={legalName} missing={missing} companies={companies} />;
}
