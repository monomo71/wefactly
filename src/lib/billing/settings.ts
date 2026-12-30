import "server-only";

import { eq } from "drizzle-orm";

import { db } from "@/db";
import { billingSettings, organization } from "@/db/schema";
import { decrypt } from "@/lib/secrets";

/** Hoe de eigenaar van weFactly betaald krijgt voor pakketten: de eigen Mollie-sleutel en het bedrijf waarin de facturen komen. */

export const BILLING_SECRET_CONTEXT = "billing:mollie";

export async function getBillingSettings() {
  const [row] = await db.select().from(billingSettings);
  return row ?? null;
}

/** Alles om te kunnen laten betalen, of null als dat nog niet compleet is ingesteld. */
export async function getBilling() {
  const [row] = await db
    .select({ secret: billingSettings.secret, isTest: billingSettings.isTest, seller: { id: organization.id, name: organization.name } })
    .from(billingSettings)
    .innerJoin(organization, eq(organization.id, billingSettings.sellerId));
  const key = row && decrypt(row.secret, BILLING_SECRET_CONTEXT);
  return row && key ? { key, isTest: row.isTest, seller: row.seller } : null;
}
export type Billing = NonNullable<Awaited<ReturnType<typeof getBilling>>>;
