import type { Metadata } from "next";
import { asc, count, eq } from "drizzle-orm";

import { db } from "@/db";
import { product, productGroup } from "@/db/schema";
import { canManageOrganization } from "@/lib/roles";
import { requireOrganization } from "@/lib/session";

import { GroupsView } from "../groups-view";

export const metadata: Metadata = { title: "Productgroepen" };

export default async function ProductGroupsPage() {
  const { organization } = await requireOrganization();
  const groups = await db
    .select({ id: productGroup.id, name: productGroup.name, itemCount: count(product.id) })
    .from(productGroup)
    .leftJoin(product, eq(product.groupId, productGroup.id))
    .where(eq(productGroup.organizationId, organization.id))
    .groupBy(productGroup.id)
    .orderBy(asc(productGroup.name));

  return (
    <GroupsView
      kind="product"
      title="Productgroepen"
      description="Groepen om producten in te delen"
      itemsLabel="Producten"
      groups={groups}
      canEdit={canManageOrganization(organization.role)}
    />
  );
}
