import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AuthCard } from "@/components/template/auth-card";
import { DetailList } from "@/components/template/view-panel";
import { formatDate } from "@/lib/dates";
import { getOpenDeletion } from "@/lib/deletions";
import { getExportYears } from "@/lib/export/data";
import { listExports } from "@/lib/export/service";
import { getMailAccount } from "@/lib/mail/account";
import { canManageOrganization } from "@/lib/roles";
import { getCurrentOrganization } from "@/lib/session";

import { BlockedActions } from "../geblokkeerd/blocked-actions";
import { ClosingDownload } from "./closing-download";

export const metadata: Metadata = { title: "Wordt verwijderd" };

/** Hier komt iedereen van een bedrijf dat wordt verwijderd. Je kunt alleen nog de administratie downloaden. */
export default async function ClosingPage() {
  const { user, organization, organizations } = await getCurrentOrganization();
  if (organization?.restriction?.kind !== "closing") redirect("/dashboard");
  const canDownload = canManageOrganization(organization.role);
  const [deletion, account, years, exports] = await Promise.all([
    getOpenDeletion(organization.id),
    getMailAccount(null),
    canDownload ? getExportYears(organization.id) : [],
    canDownload ? listExports(organization.id) : [],
  ]);
  const last = exports.find((row) => row.status === "done" && !row.byPlatform);

  return (
    <AuthCard title="Wordt verwijderd" description={`${organization.name} wordt uit weFactly verwijderd. Je gegevens zijn er nu nog.`}>
      <DetailList
        items={[
          { label: "Verwijderd vanaf", value: deletion && formatDate(deletion.deleteOn, "long"), wide: true },
          { label: "Reden", value: organization.restriction.reason, wide: true },
          ...(canDownload ? [{ label: "Laatst gedownload", value: last ? `${last.createdLabel} (${last.period.toLowerCase()})` : "Nog niet", wide: true }] : []),
          ...(account ? [{ label: "Toch verder of vragen? Mail naar", value: account.fromEmail, href: `mailto:${account.fromEmail}`, wide: true }] : []),
        ]}
      />
      <p className="text-sm text-muted-foreground">
        {canDownload
          ? "Download nu je administratie, met al je facturen als pdf. Je moet die 7 jaar bewaren voor de Belastingdienst. Na het verwijderen is er niets meer terug te halen."
          : "Alleen een eigenaar of beheerder van het bedrijf kan de administratie downloaden."}
      </p>
      {canDownload && <ClosingDownload years={years} isRunning={exports.some((row) => row.status === "running")} />}
      <BlockedActions
        others={organizations.filter((item) => item.id !== organization.id && item.restriction?.kind !== "blocked").map(({ id, name }) => ({ id, name }))}
        isPlatformAdmin={user.role === "admin"}
      />
    </AuthCard>
  );
}
