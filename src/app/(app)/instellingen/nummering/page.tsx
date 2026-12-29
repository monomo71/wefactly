import type { Metadata } from "next";

import { currentYear } from "@/lib/numbering";
import { canManageOrganization } from "@/lib/roles";
import { requireOrganization } from "@/lib/session";
import { getSequences } from "@/lib/settings";

import { NumberingForm } from "./numbering-form";

export const metadata: Metadata = { title: "Nummering" };

export default async function NumberingSettingsPage() {
  const { organization } = await requireOrganization();
  return (
    <NumberingForm
      sequences={await getSequences(organization.id)}
      year={currentYear()}
      canEdit={canManageOrganization(organization.role)}
    />
  );
}
