import type { Metadata } from "next";

import { today } from "@/lib/dates";
import { getPlanSettings, listGifts, listPlans } from "@/lib/plans";
import { termPrice } from "@/lib/plan-prices";
import { requirePlatformAdmin } from "@/lib/session";

import { PlansView } from "./plans-view";

export const metadata: Metadata = { title: "Pakketten" };

export default async function PlansPage() {
  await requirePlatformAdmin();
  const [plans, settings, gifts] = await Promise.all([listPlans(), getPlanSettings(), listGifts()]);
  return (
    <PlansView
      isEnabled={settings.isEnabled}
      plans={plans.map(({ id, kind, name, description, yearPrice, invoiceLimit, minModules, freeModules, modules, isPublic }) => ({
        id, kind, name, description, yearPrice, invoiceLimit, minModules, freeModules, modules, isPublic,
        quarterPrice: termPrice(yearPrice, "quarter", settings),
        monthPrice: termPrice(yearPrice, "month", settings),
      }))}
      gifts={gifts.map((gift) => ({ ...gift, hasEnded: gift.until !== null && gift.until < today() }))}
    />
  );
}
