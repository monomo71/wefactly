"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { FormSection, SwitchField, TextareaField, TextField } from "@/components/template/form";
import { FormPanel } from "@/components/template/form-panel";
import type { FormResult } from "@/lib/form-result";
import { addonModules } from "@/lib/modules";
import { centsInput } from "@/lib/plan-prices";

import { savePlan } from "./actions";
import type { PlanRow } from "./plans-view";

/** Pakket bewerken, of een eigen pakket maken als `plan` leeg is. Geef een nieuwe `key` mee bij elk openen. */
export function PlanPanel({ open, onOpenChange, plan }: { open: boolean; onOpenChange: (open: boolean) => void; plan: PlanRow | null }) {
  const [result, setResult] = useState<FormResult>({ ok: true });
  const [pending, startTransition] = useTransition();
  const errors = result.ok ? {} : (result.errors ?? {});
  const kind = plan?.kind ?? "custom";
  const isCustom = kind === "custom";

  function save(data: FormData) {
    startTransition(async () => {
      const next = await savePlan(plan?.id ?? null, Object.fromEntries(data));
      setResult(next);
      if (!next.ok) return;
      toast.success("Pakket opgeslagen");
      onOpenChange(false);
    });
  }

  return (
    <FormPanel
      open={open}
      onOpenChange={onOpenChange}
      title={plan?.name ?? "Eigen pakket"}
      description={isCustom ? "Alleen jij ziet dit pakket" : "Vast pakket"}
      pending={pending}
      error={result.ok ? undefined : result.message}
      onSubmit={save}
    >
      <FormSection title="Pakket">
        <TextField name="name" label="Naam" required defaultValue={plan?.name} error={errors.name} />
        {kind !== "free" && (
          <TextField name="yearPrice" label="Prijs per jaar" required inputMode="decimal" defaultValue={centsInput(plan?.yearPrice ?? 0)} description={isCustom ? "Exclusief btw. Geef je het pakket weg, dan betaalt het bedrijf niets." : "Exclusief btw en zonder losse modules."} error={errors.yearPrice} />
        )}
        {(kind === "free" || isCustom) && (
          <TextField name="invoiceLimit" label="Facturen per maand" required={!isCustom} inputMode="numeric" defaultValue={plan?.invoiceLimit ?? ""} description={isCustom ? "Laat leeg voor onbeperkt." : "Concepten, offertes en creditfacturen tellen niet mee."} error={errors.invoiceLimit} />
        )}
        <TextareaField name="description" label="Omschrijving" rows={3} defaultValue={plan?.description} description="Eén of twee zinnen voor de klant." error={errors.description} />
        {kind !== "free" && !isCustom && <SwitchField name="isPublic" label="Klanten kunnen dit pakket kiezen" description="Uit: alleen jij ziet het. Je kunt het dan nog wel weggeven." defaultChecked={plan?.isPublic} />}
      </FormSection>
      {kind === "bundle" && (
        <FormSection title="Korting">
          <TextField name="minModules" label="Vanaf hoeveel modules" required inputMode="numeric" defaultValue={plan?.minModules} error={errors.minModules} />
          <TextField name="freeModules" label="Hoeveel zijn er gratis" required inputMode="numeric" defaultValue={plan?.freeModules} description="De goedkoopste gekozen modules zijn gratis." error={errors.freeModules} />
        </FormSection>
      )}
      {isCustom && (
        <FormSection title="Modules in dit pakket">
          {addonModules.map((item) => (
            <SwitchField key={item.key} name={`module.${item.key}`} label={item.name} description={`${item.description}. Nog niet gebouwd.`} defaultChecked={plan?.modules.includes(item.key)} />
          ))}
        </FormSection>
      )}
    </FormPanel>
  );
}
