import type { Metadata } from "next";

import { getPlanSettings, listModulePrices, listPlans } from "@/lib/plans";
import { requirePlatformAdmin } from "@/lib/session";

import { PlanSettingsForm } from "./plan-settings-form";

export const metadata: Metadata = { title: "Prijzen en toeslagen" };

export default async function PlanSettingsPage() {
  await requirePlatformAdmin();
  const [{ quarterPercent, quarterCosts, monthPercent, monthCosts, graceDays, updatedAt }, modules, plans] = await Promise.all([getPlanSettings(), listModulePrices(), listPlans()]);
  const example = plans.find((item) => item.kind === "basic");
  return <PlanSettingsForm key={updatedAt.getTime()} settings={{ quarterPercent, quarterCosts, monthPercent, monthCosts }} graceDays={graceDays} modules={modules} example={{ name: example?.name ?? "", yearPrice: example?.yearPrice ?? 0 }} />;
}
