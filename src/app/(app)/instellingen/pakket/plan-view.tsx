"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/template/confirm-dialog";
import { HelpSteps } from "@/components/template/help-steps";
import { Notice } from "@/components/template/notice";
import { Page } from "@/components/template/page";
import { Panel } from "@/components/template/panel";
import { Refresh } from "@/components/template/refresh";
import { StatTiles } from "@/components/template/stat-tiles";
import { StatusPill, type Tone } from "@/components/template/status-pill";
import { SummaryList } from "@/components/template/summary-list";
import { Button } from "@/components/ui/button";
import type { FormResult } from "@/lib/form-result";
import { type Surcharges, type Term, terms } from "@/lib/plan-prices";
import { formatEuro } from "@/lib/price";

import { cancelPlan, payMissedPlan, resumePlan } from "./actions";
import { type PlanChoice, PlanPanel } from "./plan-panel";

type PaymentStatus = "open" | "paid" | "failed" | "returned";
type PlanViewProps = {
  current: { id: string; name: string; isGift: boolean; untilLabel: string | null };
  quota: { used: number; limit: number; resetsOnLabel: string } | null;
  isSeller: boolean;
  canChoose: boolean;
  hasBilling: boolean;
  isTest: boolean;
  subscription: {
    renewPlanId: string;
    renewPlanName: string;
    renewTerm: Term | null;
    /** Inclusief btw, in centen. */
    renewAmount: number;
    untilLabel: string;
    renewsOnLabel: string;
    isCanceled: boolean;
    canResume: boolean;
    /** De verlenging wordt op dit moment afgeschreven. */
    isCollecting: boolean;
  } | null;
  /** De betaling is mislukt, maar het pakket loopt nog even door. Bedrag inclusief btw, in centen. */
  grace: { untilLabel: string; amount: number; label: string } | null;
  hasFailed: boolean;
  /** Hoe de betaling ervoor staat als de klant net terugkomt van Mollie. */
  returned: "open" | "paid" | "failed" | null;
  choices: PlanChoice[];
  payments: { id: string; title: string; detail: string; status: PaymentStatus; amount: number; invoiceNumber: string | null }[];
  surcharges: Surcharges;
};

const euro = (cents: number) => formatEuro(cents / 100);
const statuses: Record<PaymentStatus, { label: string; tone: Tone }> = {
  open: { label: "Loopt", tone: "blue" },
  paid: { label: "Betaald", tone: "green" },
  failed: { label: "Niet gelukt", tone: "red" },
  returned: { label: "Teruggegaan", tone: "amber" },
};
const returnTexts = {
  paid: ["Bedankt, je betaling is binnen", "Je pakket is meteen ingegaan."],
  open: ["We wachten nog op je betaling", "Heb je betaald? Dan staat je pakket hier meestal binnen een minuut."],
  failed: ["De betaling is niet gelukt", "Er is niets afgeschreven. Je kunt het opnieuw proberen."],
} as const;

export function PlanView({ current, quota, isSeller, canChoose, hasBilling, isTest, subscription, grace, hasFailed, returned, choices, payments, surcharges }: PlanViewProps) {
  const [panel, setPanel] = useState<{ open: boolean; key: number; choice: PlanChoice | null }>({ open: false, key: 0, choice: null });
  const [cancelOpen, setCancelOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const isRenewing = subscription !== null && !subscription.isCanceled;

  function run(action: () => Promise<FormResult>, done: string) {
    startTransition(async () => {
      const result = await action();
      if (result.ok) toast.success(done);
      else toast.error(result.message);
    });
  }

  function payNow() {
    startTransition(async () => {
      const result = await payMissedPlan();
      if (result.ok) window.location.assign(result.url);
      else toast.error(result.message ?? "Betalen lukt nu niet. Probeer het later opnieuw.");
    });
  }

  let state: string | undefined;
  if (isSeller) state = "Dit is het bedrijf van weFactly zelf";
  else if (current.isGift) state = `Gratis gekregen, ${current.untilLabel ? `tot en met ${current.untilLabel}` : "zonder einddatum"}`;
  else if (grace) state = `Nog niet betaald, je houdt het tot en met ${grace.untilLabel}`;
  else if (subscription?.isCollecting) state = "De verlenging wordt nu afgeschreven";
  else if (subscription?.isCanceled) state = `Opgezegd, loopt tot en met ${subscription.untilLabel}`;
  else if (subscription) state = `Betaald tot en met ${subscription.untilLabel}`;

  const stats = [
    { label: "Je pakket", value: current.name, hint: state },
    {
      label: "Definitief deze maand",
      value: quota ? `${quota.used} van ${quota.limit}` : "Onbeperkt",
      hint: quota ? `Op ${quota.resetsOnLabel} begint de telling opnieuw. Concepten, offertes en creditfacturen tellen niet mee.` : undefined,
    },
  ];
  if (isRenewing && !current.isGift && subscription.renewTerm && !subscription.isCollecting) {
    stats.push({ label: "Volgende betaling", value: euro(subscription.renewAmount), hint: `Op ${subscription.renewsOnLabel}, voor ${subscription.renewPlanName}, ${terms[subscription.renewTerm].label.toLowerCase()}` });
  }

  const isOwn = (choice: PlanChoice) => grace !== null && !current.isGift && choice.id === current.id;
  const chooseLabel = (choice: PlanChoice) => (isOwn(choice) ? "Termijn wijzigen" : !isRenewing ? "Kiezen" : choice.id === subscription.renewPlanId ? "Termijn wijzigen" : "Overstappen");
  const mayPick = canChoose && !subscription?.isCanceled && !subscription?.isCollecting;

  return (
    <Page
      title="Pakket"
      description="Wat je hebt en wat je kunt kiezen"
      actions={
        canChoose &&
        (subscription || grace) &&
        (isRenewing || grace ? (
          <Button size="sm" variant="outline" disabled={pending} onClick={() => setCancelOpen(true)}>Opzeggen</Button>
        ) : (
          subscription?.canResume && <Button size="sm" disabled={pending} onClick={() => run(resumePlan, "Je pakket wordt weer verlengd")}>Toch verlengen</Button>
        ))
      }
    >
      {returned && (
        <Notice title={returnTexts[returned][0]} tone={returned === "failed" ? "warning" : "neutral"}>
          {returnTexts[returned][1]}
        </Notice>
      )}
      {returned === "open" && <Refresh />}
      {grace && !current.isGift && returned !== "open" && (
        <Notice title="De betaling van je pakket is niet gelukt" action={canChoose && <Button size="sm" disabled={pending} onClick={payNow}>Nu betalen</Button>}>
          {`Je houdt je pakket tot en met ${grace.untilLabel}. Betaal voor die tijd ${euro(grace.amount)} voor ${grace.label}, dan loopt alles gewoon door en wordt het daarna weer automatisch verlengd. Anders krijg je het gratis pakket. Al je gegevens blijven bewaard.`}
        </Notice>
      )}
      {hasFailed && !returned && <Notice title="De automatische betaling is niet gelukt">Je hebt nu het gratis pakket. Al je gegevens zijn er nog. Kies hieronder je pakket opnieuw om verder te gaan.</Notice>}
      <StatTiles stats={stats} />
      {choices.map((choice) => (
        <Panel
          key={choice.id}
          title={choice.name}
          hint={choice.description}
          action={
            <div className="flex flex-wrap items-center justify-end gap-3">
              {choice.id === current.id && <StatusPill tone="green">Je pakket</StatusPill>}
              {choice.isPayable && mayPick && (
                <Button size="sm" variant={isRenewing || isOwn(choice) ? "outline" : "default"} onClick={() => setPanel(({ key }) => ({ open: true, key: key + 1, choice }))}>{chooseLabel(choice)}</Button>
              )}
            </div>
          }
        >
          <StatTiles
            stats={
              choice.prices[0].excl === 0
                ? [{ label: "Prijs", value: euro(0) }]
                : choice.prices.map(({ term, excl }) => ({ label: terms[term].label, value: euro(excl), hint: term === "year" ? "Geen toeslag" : `${euro(excl * terms[term].payments)} per jaar` }))
            }
          />
        </Panel>
      ))}
      <HelpSteps
        title="Waarom per kwartaal of per maand meer kost"
        steps={[
          "Voor elke betaling betalen wij kosten aan de betaalprovider. Per jaar is dat één keer, per kwartaal vier keer en per maand twaalf keer.",
          `Per kwartaal komt er ${surcharges.quarterPercent}% bij, plus ${euro(surcharges.quarterCosts)} per betaling. Per maand is dat ${surcharges.monthPercent}% plus ${euro(surcharges.monthCosts)} per betaling.`,
          "Betaal je per jaar, dan betaal je geen toeslag.",
        ]}
        note={`De prijzen hierboven zijn exclusief btw en zonder losse modules.${hasBilling ? (isTest ? " Let op: betalen staat in de testmodus, er wordt niets echt afgeschreven." : "") : " Wil je een ander pakket? Vraag het aan de beheerder van weFactly, die zet het voor je klaar."}`}
      />
      {payments.length > 0 && (
        <Panel title="Betalingen" hint="Bedragen inclusief btw">
          <SummaryList
            items={payments.map((item) => ({
              id: item.id,
              title: item.title,
              detail: item.detail,
              value: euro(item.amount),
              badge: (
                <>
                  {item.invoiceNumber && <Button size="sm" variant="outline" nativeButton={false} render={<a href={`/api/pakket/facturen/${item.id}`} target="_blank" rel="noreferrer" aria-label={`Factuur ${item.invoiceNumber} openen`} />}>Factuur</Button>}
                  <StatusPill tone={statuses[item.status].tone}>{statuses[item.status].label}</StatusPill>
                </>
              ),
            }))}
            empty=""
          />
        </Panel>
      )}
      {panel.choice && (
        <PlanPanel
          key={panel.key}
          open={panel.open}
          onOpenChange={(open) => setPanel((state) => ({ ...state, open }))}
          choice={panel.choice}
          defaultTerm={(isRenewing && subscription.renewTerm) || "year"}
          startsOnLabel={isRenewing ? subscription.renewsOnLabel : null}
        />
      )}
      <ConfirmDialog
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        title="Pakket opzeggen?"
        description={
          grace
            ? "Je pakket stopt meteen en je krijgt het gratis pakket. Je hoeft niets meer te betalen en krijgt geen herinneringen meer. Al je gegevens blijven bewaard."
            : subscription?.isCollecting
            ? "De nieuwe periode wordt al afgeschreven en loopt nog door tot het einde. Daarna wordt er niets meer afgeschreven en krijg je het gratis pakket."
            : `Er wordt niets meer afgeschreven. Je pakket loopt door tot en met ${subscription?.untilLabel ?? ""}. Daarna krijg je het gratis pakket. Al je gegevens blijven bewaard.`
        }
        confirmLabel="Opzeggen"
        onConfirm={() => {
          setCancelOpen(false);
          run(cancelPlan, "Je pakket is opgezegd");
        }}
      />
    </Page>
  );
}
