import type { Metadata } from "next";
import { asc, count, eq } from "drizzle-orm";

import { db } from "@/db";
import { product, productUnit } from "@/db/schema";
import { canManageOrganization } from "@/lib/roles";
import { requireOrganization } from "@/lib/session";

import { GroupsView } from "../groups-view";

export const metadata: Metadata = { title: "Eenheden" };

export default async function UnitsPage() {
  const { organization } = await requireOrganization();
  const groups = await db
    .select({ id: productUnit.id, name: productUnit.name, itemCount: count(product.id) })
    .from(productUnit)
    .leftJoin(product, eq(product.unitId, productUnit.id))
    .where(eq(productUnit.organizationId, organization.id))
    .groupBy(productUnit.id)
    .orderBy(asc(productUnit.name));

  return (
    <GroupsView
      kind="unit"
      title="Eenheden"
      description="Waarin je telt, zoals stuk, uur en meter"
      itemsLabel="Producten"
      noun="eenheid"
      nounPlural="eenheden"
      groups={groups}
      canEdit={canManageOrganization(organization.role)}
    />
  );
}
