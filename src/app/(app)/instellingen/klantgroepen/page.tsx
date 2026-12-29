import type { Metadata } from "next";
import { asc, count, eq } from "drizzle-orm";

import { db } from "@/db";
import { customer, customerGroup } from "@/db/schema";
import { canManageOrganization } from "@/lib/roles";
import { requireOrganization } from "@/lib/session";

import { CustomerGroupsView } from "./customer-groups-view";

export const metadata: Metadata = { title: "Klantgroepen" };

export default async function CustomerGroupsPage() {
  const { organization } = await requireOrganization();
  const groups = await db
    .select({ id: customerGroup.id, name: customerGroup.name, customerCount: count(customer.id) })
    .from(customerGroup)
    .leftJoin(customer, eq(customer.groupId, customerGroup.id))
    .where(eq(customerGroup.organizationId, organization.id))
    .groupBy(customerGroup.id)
    .orderBy(asc(customerGroup.name));

  return <CustomerGroupsView groups={groups} canEdit={canManageOrganization(organization.role)} />;
}
