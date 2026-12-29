import type { Metadata } from "next";

import { canManageOrganization } from "@/lib/roles";
import { requireOrganization } from "@/lib/session";
import { getSettings } from "@/lib/settings";

import { CompanyForm } from "./company-form";

export const metadata: Metadata = { title: "Bedrijf" };

export default async function CompanySettingsPage() {
  const { organization } = await requireOrganization();
  return <CompanyForm settings={await getSettings(organization)} canEdit={canManageOrganization(organization.role)} />;
}
