import type { Metadata } from "next";

import { canManageOrganization } from "@/lib/roles";
import { requireOrganization } from "@/lib/session";
import { getSettings } from "@/lib/settings";

import { VatForm } from "./vat-form";

export const metadata: Metadata = { title: "Btw en betaling" };

export default async function VatSettingsPage() {
  const { organization } = await requireOrganization();
  return <VatForm settings={await getSettings(organization)} canEdit={canManageOrganization(organization.role)} />;
}
