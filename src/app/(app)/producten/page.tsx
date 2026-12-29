import type { Metadata } from "next";
import { asc, desc, eq } from "drizzle-orm";

import { db } from "@/db";
import { product, productGroup } from "@/db/schema";
import { requireOrganization } from "@/lib/session";
import { getSettings } from "@/lib/settings";

import { ProductsView } from "./products-view";

export const metadata: Metadata = { title: "Producten" };

export default async function ProductsPage() {
  const { organization } = await requireOrganization();
  const [products, groups, settings] = await Promise.all([
    db
      .select({
        id: product.id,
        number: product.number,
        name: product.name,
        description: product.description,
        groupId: product.groupId,
        priceExcl: product.priceExcl,
        priceIncl: product.priceIncl,
        priceBasis: product.priceBasis,
        vatRate: product.vatRate,
        maxQuantity: product.maxQuantity,
        imageId: product.imageId,
      })
      .from(product)
      .where(eq(product.organizationId, organization.id))
      .orderBy(desc(product.createdAt)),
    db
      .select({ id: productGroup.id, name: productGroup.name })
      .from(productGroup)
      .where(eq(productGroup.organizationId, organization.id))
      .orderBy(asc(productGroup.name)),
    getSettings(organization),
  ]);

  return (
    <ProductsView
      products={products.map((item) => ({ ...item, priceExcl: Number(item.priceExcl), priceIncl: Number(item.priceIncl) }))}
      groups={groups}
      defaultVatRate={settings.defaultVatRate}
    />
  );
}
