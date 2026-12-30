import type { Metadata } from "next";

import { getLastGood } from "@/lib/backups/service";
import { formatMoment } from "@/lib/dates";
import { listOrganizations } from "@/lib/organizations";
import { requirePlatformAdmin } from "@/lib/session";

import { OrganizationsView } from "./organizations-view";

export const metadata: Metadata = { title: "Bedrijven" };

export default async function OrganizationsPage() {
  await requirePlatformAdmin();
  const [organizations, lastGood] = await Promise.all([listOrganizations(), getLastGood()]);
  return (
    <OrganizationsView
      now={new Date().getTime()}
      lastBackup={lastGood ? formatMoment(lastGood.createdAt) : "Nog geen"}
      organizations={organizations.map((item) => ({ ...item, createdAt: item.createdAt.getTime(), lastActiveAt: item.lastActiveAt?.getTime() ?? null }))}
    />
  );
}
