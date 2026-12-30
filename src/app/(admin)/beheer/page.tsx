import type { Metadata } from "next";

import { StatusPill } from "@/components/template/status-pill";
import { getLastGood } from "@/lib/backups/service";
import { addDays, formatMoment, today } from "@/lib/dates";
import { listDeleted } from "@/lib/deletions";
import { getPlatformSettings } from "@/lib/mail/account";
import { listOrganizations } from "@/lib/organizations";
import { FREE_PLAN, listPlans } from "@/lib/plans";
import { requirePlatformAdmin } from "@/lib/session";

import { OrganizationsView } from "./organizations-view";

/** Hoe het staat met het verwijderen uit de back-ups. */
function backupStatus({ cleanBackups, backupsCleanedAt, backupsMessage }: Awaited<ReturnType<typeof listDeleted>>[number]) {
  if (!cleanBackups) return "Nog in back-ups tot die verlopen";
  if (backupsCleanedAt) return "Ook uit back-ups";
  return backupsMessage ? "Nog in een back-up" : "Wordt uit back-ups gehaald";
}

export const metadata: Metadata = { title: "Bedrijven" };

export default async function OrganizationsPage() {
  await requirePlatformAdmin();
  const [organizations, lastGood, deleted, plans, settings] = await Promise.all([listOrganizations(), getLastGood(), listDeleted(), listPlans(), getPlatformSettings()]);
  return (
    <OrganizationsView
      plans={plans.map(({ id, name, description }) => ({ id, name, description }))}
      freePlanId={FREE_PLAN}
      inactivity={{ months: settings.inactiveMonths, days: settings.inactiveResponseDays }}
      isRegistrationOpen={settings.registrationOpen}
      now={new Date().getTime()}
      today={today()}
      defaultDeleteOn={addDays(today(), 30)}
      deleted={deleted.map((row) => ({
        id: row.id,
        title: row.organizationName,
        detail: `Verwijderd door ${row.deletedByName}${row.backupsMessage ? `. ${row.backupsMessage}` : ""}`,
        value: row.deletedAt ? formatMoment(row.deletedAt) : "",
        badge: <StatusPill tone={row.backupsCleanedAt ? "green" : row.backupsMessage ? "red" : row.cleanBackups ? "blue" : "neutral"}>{backupStatus(row)}</StatusPill>,
      }))}
      lastBackup={lastGood ? formatMoment(lastGood.createdAt) : "Nog geen"}
      organizations={organizations.map((item) => ({ ...item, createdAt: item.createdAt.getTime(), lastActiveAt: item.lastActiveAt?.getTime() ?? null }))}
    />
  );
}
