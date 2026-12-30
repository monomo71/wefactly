import type { Metadata } from "next";

import { today } from "@/lib/dates";
import { describeSubscription } from "@/lib/organizations";
import { getPlanSettings, listGifts, listPlans, listSubscriptions } from "@/lib/plans";
import { termPrice } from "@/lib/plan-prices";
import { requirePlatformAdmin } from "@/lib/session";

import { PlansView } from "./plans-view";

export const metadata: Metadata = { title: "Pakketten" };

export default async function PlansPage() {
  await requirePlatformAdmin();
  const [plans, settings, gifts, subscriptions] = await Promise.all([listPlans(), getPlanSettings(), listGifts(), listSubscriptions()]);
  return (
    <PlansView
      isEnabled={settings.isEnabled}
      plans={plans.map(({ id, kind, name, description, yearPrice, invoiceLimit, minModules, freeModules, modules, isPublic }) => ({
        id, kind, name, description, yearPrice, invoiceLimit, minModules, freeModules, modules, isPublic,
        quarterPrice: termPrice(yearPrice, "quarter", settings),
        monthPrice: termPrice(yearPrice, "month", settings),
      }))}
      subscriptions={subscriptions.map((row) => ({ organizationId: row.organizationId, organizationName: row.organizationName, planId: row.planId ?? "", description: describeSubscription(row) ?? "", amount: row.canceledAt ? null : row.renewAmount }))}
      gifts={gifts.map((gift) => ({ ...gift, hasEnded: gift.until !== null && gift.until < today() }))}
    />
  );
}
