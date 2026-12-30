import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AuthCard } from "@/components/template/auth-card";
import { DetailList } from "@/components/template/view-panel";
import { getMailAccount } from "@/lib/mail/account";
import { getCurrentOrganization } from "@/lib/session";

import { BlockedActions } from "./blocked-actions";

export const metadata: Metadata = { title: "Geblokkeerd" };

/** Hier komt iedereen van een geblokkeerd bedrijf. */
export default async function BlockedPage() {
  const { user, organization, organizations } = await getCurrentOrganization();
  if (organization?.restriction?.kind !== "blocked") redirect("/dashboard");
  const contact = (await getMailAccount(null))?.fromEmail;

  return (
    <AuthCard title="Geen toegang" description={`${organization.name} is geblokkeerd. Je gegevens zijn niet verwijderd.`}>
      <DetailList
        items={[
          { label: "Reden", value: organization.restriction.reason, wide: true },
          ...(contact ? [{ label: "Vragen? Mail naar", value: contact, href: `mailto:${contact}`, wide: true }] : []),
        ]}
      />
      <BlockedActions
        others={organizations.filter((item) => item.id !== organization.id && item.restriction?.kind !== "blocked").map(({ id, name }) => ({ id, name }))}
        isPlatformAdmin={user.role === "admin"}
      />
    </AuthCard>
  );
}
