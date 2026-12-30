import type { Metadata } from "next";
import { count, desc } from "drizzle-orm";

import { db } from "@/db";
import { member, organization, organizationModule, user } from "@/db/schema";
import { getLastGood } from "@/lib/backups/service";
import { formatMoment } from "@/lib/dates";
import { requirePlatformAdmin } from "@/lib/session";

import { OrganizationsView } from "./organizations-view";

export const metadata: Metadata = { title: "Organisaties" };

export default async function OrganizationsPage() {
  await requirePlatformAdmin();

  const [organizations, memberCounts, modules, [users], lastGood] = await Promise.all([
    db
      .select({ id: organization.id, name: organization.name, createdAt: organization.createdAt })
      .from(organization)
      .orderBy(desc(organization.createdAt)),
    db.select({ organizationId: member.organizationId, total: count() }).from(member).groupBy(member.organizationId),
    db.select({ organizationId: organizationModule.organizationId, key: organizationModule.moduleKey }).from(organizationModule),
    db.select({ total: count() }).from(user),
    getLastGood(),
  ]);

  const memberCount = new Map(memberCounts.map((row) => [row.organizationId, row.total]));
  const modulesByOrganization = Map.groupBy(modules, (row) => row.organizationId);

  return (
    <OrganizationsView
      userCount={users.total}
      lastBackup={lastGood ? formatMoment(lastGood.createdAt) : "Nog geen"}
      organizations={organizations.map((item) => ({
        id: item.id,
        name: item.name,
        createdAt: item.createdAt.getTime(),
        createdLabel: item.createdAt.toLocaleDateString("nl-NL", { dateStyle: "long", timeZone: "Europe/Amsterdam" }),
        memberCount: memberCount.get(item.id) ?? 0,
        modules: modulesByOrganization.get(item.id)?.map((row) => row.key) ?? [],
      }))}
    />
  );
}
