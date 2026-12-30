import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { getBilling } from "@/lib/billing/settings";
import { inclVat } from "@/lib/billing/invoices";
import { getSubscription, listPlanPayments, syncPlanPayments } from "@/lib/billing/subscriptions";
import { addDays, formatDate } from "@/lib/dates";
import { type Term, termPrice, terms } from "@/lib/plan-prices";
import { getInvoiceQuota, getOrganizationPlan, getPlanSettings, isInGrace, isRunning, listPlans } from "@/lib/plans";
import { db } from "@/db";
import { canManageOrganization } from "@/lib/roles";
import { requireOrganization } from "@/lib/session";
import { getSettings } from "@/lib/settings";

import { PlanView } from "./plan-view";

export const metadata: Metadata = { title: "Pakket" };

export default async function PlanPage({ searchParams }: { searchParams: Promise<{ terug?: string | string[] }> }) {
  const { organization } = await requireOrganization();
  const settings = await getPlanSettings();
  if (!settings.isEnabled) notFound();
  const isBack = (await searchParams).terug !== undefined;
  // De klant komt net terug van Mollie; de melding van Mollie kan nog onderweg zijn.
  if (isBack) await syncPlanPayments(organization.id);
  const billing = await getBilling();
  const [current, quota, plans, own, isPaid, payments, vatRate] = await Promise.all([
    getOrganizationPlan(organization.id),
    getInvoiceQuota(organization.id),
    listPlans(),
    getSubscription(organization.id),
    isRunning(db, organization.id),
    listPlanPayments(organization.id),
    billing ? getSettings(billing.seller).then((seller) => seller.defaultVatRate) : 21,
  ]);
  const isSeller = billing?.seller.id === organization.id;
  const last = payments[0];
  const grace = own && isInGrace(own) ? own : null;

  return (
    <PlanView
      current={{ id: current.plan.id, name: current.plan.name, isGift: current.isGift, untilLabel: current.until && formatDate(current.until, "long") }}
      quota={quota && { used: quota.used, limit: quota.limit, resetsOnLabel: formatDate(quota.resetsOn, "long") }}
      isSeller={isSeller}
      canChoose={billing !== null && !isSeller && !current.isGift && !organization.restriction && canManageOrganization(organization.role)}
      hasBilling={billing !== null}
      isTest={billing?.isTest ?? false}
      subscription={
        isPaid && !grace && own?.paidUntil
          ? {
              renewPlanId: own.renewPlanId ?? "",
              renewPlanName: plans.find((item) => item.id === own.renewPlanId)?.name ?? "",
              renewTerm: own.renewTerm,
              renewAmount: own.renewAmount === null ? 0 : inclVat(own.renewAmount, vatRate),
              untilLabel: formatDate(own.paidUntil, "long"),
              renewsOnLabel: formatDate(addDays(own.paidUntil, 1), "long"),
              isCanceled: own.canceledAt !== null,
              canResume: own.mandateId !== null,
              isCollecting: payments.some((item) => item.kind === "recurring" && item.status === "open"),
            }
          : null
      }
      grace={
        grace?.graceUntil && grace.renewTerm && grace.renewAmount !== null
          ? {
              untilLabel: formatDate(grace.graceUntil, "long"),
              amount: inclVat(grace.renewAmount, vatRate),
              label: `${plans.find((item) => item.id === grace.renewPlanId)?.name ?? ""}, ${terms[grace.renewTerm].label.toLowerCase()}`,
            }
          : null
      }
      hasFailed={!isPaid && own?.canceledAt == null && own?.renewalFailedAt != null}
      returned={isBack && last?.kind === "first" ? last.status : null}
      choices={plans
        .filter((item) => item.isPublic)
        .map((item) => ({
          id: item.id,
          name: item.name,
          description: item.description,
          isPayable: (item.kind === "basic" || item.kind === "all") && item.yearPrice > 0,
          prices: (Object.keys(terms) as Term[]).map((term) => {
            const excl = termPrice(item.yearPrice, term, settings);
            return { term, excl, incl: inclVat(excl, vatRate) };
          }),
        }))}
      payments={payments.map((item) => ({
        id: item.id,
        title: `${item.planName}, ${terms[item.term].label.toLowerCase()}`,
        detail: item.periodStart && item.periodEnd ? `${formatDate(item.periodStart, "long")} tot en met ${formatDate(item.periodEnd, "long")}` : "Nog niet betaald",
        status: item.returned >= item.amountIncl ? ("returned" as const) : item.status,
        amount: item.amountIncl,
        invoiceNumber: item.invoiceNumber,
      }))}
      surcharges={{ quarterPercent: settings.quarterPercent, quarterCosts: settings.quarterCosts, monthPercent: settings.monthPercent, monthCosts: settings.monthCosts }}
    />
  );
}
