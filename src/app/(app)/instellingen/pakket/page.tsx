import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { HelpSteps } from "@/components/template/help-steps";
import { Page } from "@/components/template/page";
import { Panel } from "@/components/template/panel";
import { StatTiles } from "@/components/template/stat-tiles";
import { StatusPill } from "@/components/template/status-pill";
import { formatDate } from "@/lib/dates";
import { type Term, termPrice, terms } from "@/lib/plan-prices";
import { getInvoiceQuota, getOrganizationPlan, getPlanSettings, listPlans } from "@/lib/plans";
import { formatEuro } from "@/lib/price";
import { requireOrganization } from "@/lib/session";

export const metadata: Metadata = { title: "Pakket" };

const euro = (cents: number) => formatEuro(cents / 100);

export default async function PlanPage() {
  const { organization } = await requireOrganization();
  const settings = await getPlanSettings();
  if (!settings.isEnabled) notFound();
  const [current, quota, plans] = await Promise.all([getOrganizationPlan(organization.id), getInvoiceQuota(organization.id), listPlans()]);
  const choices = plans.filter((item) => item.isPublic);

  const priceOf = (yearPrice: number, term: Term) => {
    const price = termPrice(yearPrice, term, settings);
    return { label: terms[term].label, value: euro(price), hint: term === "year" ? "Geen toeslag" : `${euro(price * terms[term].payments)} per jaar` };
  };

  return (
    <Page title="Pakket" description="Wat je hebt en wat je kunt kiezen">
      <StatTiles
        stats={[
          { label: "Je pakket", value: current.plan.name, hint: current.isGift ? `Gratis gekregen, ${current.until ? `tot en met ${formatDate(current.until, "long")}` : "zonder einddatum"}` : undefined },
          {
            label: "Definitief deze maand",
            value: quota ? `${quota.used} van ${quota.limit}` : "Onbeperkt",
            hint: quota ? `Op ${formatDate(quota.resetsOn, "long")} begint de telling opnieuw. Concepten, offertes en creditfacturen tellen niet mee.` : undefined,
          },
        ]}
      />
      {choices.map((item) => (
        <Panel key={item.id} title={item.name} hint={item.description} action={item.id === current.plan.id && <StatusPill tone="green">Je pakket</StatusPill>}>
          <StatTiles stats={item.yearPrice === 0 ? [{ label: "Prijs", value: euro(0) }] : [priceOf(item.yearPrice, "year"), priceOf(item.yearPrice, "quarter"), priceOf(item.yearPrice, "month")]} />
        </Panel>
      ))}
      <HelpSteps
        title="Waarom per kwartaal of per maand meer kost"
        steps={[
          "Voor elke betaling betalen wij kosten aan de betaalprovider. Per jaar is dat één keer, per kwartaal vier keer en per maand twaalf keer.",
          `Per kwartaal komt er ${settings.quarterPercent}% bij, plus ${euro(settings.quarterCosts)} per betaling. Per maand is dat ${settings.monthPercent}% plus ${euro(settings.monthCosts)} per betaling.`,
          "Betaal je per jaar, dan betaal je geen toeslag.",
        ]}
        note="Alle prijzen zijn exclusief btw en zonder losse modules. Wil je een ander pakket? Vraag het aan de beheerder van weFactly, die zet het voor je klaar."
      />
    </Page>
  );
}
