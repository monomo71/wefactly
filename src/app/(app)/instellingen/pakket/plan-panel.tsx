"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { FormSection, SelectField, SwitchField } from "@/components/template/form";
import { FormPanel } from "@/components/template/form-panel";
import { DetailList } from "@/components/template/view-panel";
import type { FormResult } from "@/lib/form-result";
import { type Term, terms } from "@/lib/plan-prices";
import { formatEuro } from "@/lib/price";

import { changePlan, choosePlan } from "./actions";

export type PlanChoice = { id: string; name: string; description: string; isPayable: boolean; prices: { term: Term; excl: number; incl: number }[] };

type PlanPanelProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  choice: PlanChoice;
  defaultTerm: Term;
  /** Dag waarop een wijziging ingaat. Leeg bij een nieuw pakket, dan volgt de betaling meteen. */
  startsOnLabel: string | null;
};

const euro = (cents: number) => formatEuro(cents / 100);

/** Een pakket kiezen en betalen, of kiezen waarmee er straks wordt verlengd. Geef een nieuwe `key` mee bij elk openen. */
export function PlanPanel({ open, onOpenChange, choice, defaultTerm, startsOnLabel }: PlanPanelProps) {
  const [term, setTerm] = useState<Term>(defaultTerm);
  const [result, setResult] = useState<FormResult>({ ok: true });
  const [pending, startTransition] = useTransition();
  const price = choice.prices.find((item) => item.term === term) ?? choice.prices[0];
  const yearly = choice.prices.find((item) => item.term === "year") ?? price;
  const { unit, payments } = terms[term];
  const extra = price.incl * payments - yearly.incl;

  function submit(data: FormData) {
    startTransition(async () => {
      if (startsOnLabel) {
        const next = await changePlan(choice.id, term);
        setResult(next);
        if (!next.ok) return;
        toast.success("Je keuze is opgeslagen");
        onOpenChange(false);
        return;
      }
      const next = await choosePlan(choice.id, term, data.has("agree"));
      setResult(next.ok ? { ok: true } : next);
      if (next.ok) window.location.assign(next.url);
    });
  }

  return (
    <FormPanel
      open={open}
      onOpenChange={onOpenChange}
      title={choice.name}
      description={startsOnLabel ? `Gaat in op ${startsOnLabel}` : "Gaat in zodra je hebt betaald"}
      submitLabel={startsOnLabel ? "Opslaan" : "Naar betalen"}
      pending={pending}
      error={result.ok ? undefined : result.message}
      onSubmit={submit}
    >
      <FormSection title="Betalen">
        <SelectField
          name="term"
          label="Hoe vaak betaal je"
          wide
          options={choice.prices.map((item) => ({ value: item.term, label: `${terms[item.term].label}, ${euro(item.incl)} inclusief btw` }))}
          value={term}
          onValueChange={(value) => setTerm(value as Term)}
          description={extra > 0 ? `Per ${unit} betalen kost ${euro(extra)} per jaar meer dan in één keer. Dat komt door de kosten van elke losse betaling.` : "Dit is de voordeligste keuze."}
        />
        <div className="sm:col-span-2">
          <DetailList
            items={[
              { label: "Exclusief btw", value: euro(price.excl) },
              { label: "Btw", value: euro(price.incl - price.excl) },
              { label: `Je betaalt per ${unit}`, value: euro(price.incl) },
              ...(payments > 1 ? [{ label: "Dat is per jaar", value: euro(price.incl * payments) }] : []),
            ]}
          />
        </div>
      </FormSection>
      {!startsOnLabel && (
        <FormSection title="Verlengen">
          <SwitchField
            name="agree"
            label="Automatisch verlengen"
            description={`Ik geef toestemming om ${euro(price.incl)} per ${unit} automatisch van mijn rekening af te schrijven, tot ik opzeg. Een week vooraf krijg ik bericht. Opzeggen kan altijd; het pakket loopt dan door tot het einde van de betaalde periode.`}
          />
        </FormSection>
      )}
    </FormPanel>
  );
}
