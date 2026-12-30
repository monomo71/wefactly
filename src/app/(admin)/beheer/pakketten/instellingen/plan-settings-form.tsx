"use client";

import Link from "next/link";

import { FormSection, SwitchField, TextField } from "@/components/template/form";
import { HelpSteps } from "@/components/template/help-steps";
import { SettingsForm } from "@/components/template/settings-form";
import { Button } from "@/components/ui/button";
import { centsInput, type Surcharges, termPrice, terms } from "@/lib/plan-prices";
import { formatEuro } from "@/lib/price";

import { savePlanSettings } from "../actions";

type PlanSettingsFormProps = {
  settings: Surcharges;
  graceDays: number;
  modules: { key: string; name: string; description: string; yearPrice: number; isForSale: boolean }[];
  /** Pakket waarmee het voorbeeld rekent. */
  example: { name: string; yearPrice: number };
};

const euro = (cents: number) => formatEuro(cents / 100);

export function PlanSettingsForm({ settings, graceDays, modules, example }: PlanSettingsFormProps) {
  const describe = (term: "quarter" | "month") => {
    const price = termPrice(example.yearPrice, term, settings);
    return `Per ${terms[term].unit}: ${euro(price)} per keer, dus ${euro(price * terms[term].payments)} per jaar.`;
  };
  return (
    <SettingsForm
      title="Prijzen en toeslagen"
      description="Alle bedragen zijn exclusief btw"
      canEdit
      action={savePlanSettings}
      extraActions={<Button size="sm" variant="outline" nativeButton={false} render={<Link href="/beheer/pakketten" />}>Terug</Button>}
    >
      {(errors) => (
        <>
          <FormSection title="Toeslag per kwartaal of per maand">
            <TextField name="quarterPercent" label="Per kwartaal, in procenten" inputMode="numeric" defaultValue={settings.quarterPercent} error={errors.quarterPercent} />
            <TextField name="quarterCosts" label="Per kwartaal, betaalkosten" inputMode="decimal" defaultValue={centsInput(settings.quarterCosts)} description="Komt er bij elke betaling bij." error={errors.quarterCosts} />
            <TextField name="monthPercent" label="Per maand, in procenten" inputMode="numeric" defaultValue={settings.monthPercent} error={errors.monthPercent} />
            <TextField name="monthCosts" label="Per maand, betaalkosten" inputMode="decimal" defaultValue={centsInput(settings.monthCosts)} description="Komt er bij elke betaling bij." error={errors.monthCosts} />
            <HelpSteps
              title={`Zo betaalt een klant voor ${example.name}`}
              steps={[`Per jaar: ${euro(example.yearPrice)}, zonder toeslag.`, describe("quarter"), describe("month")]}
              note="Dit voorbeeld rekent met de opgeslagen bedragen. Kijk bij je betaalprovider wat een automatische incasso kost; bij Mollie was dat in december 2026 € 0,35."
            />
          </FormSection>
          <FormSection title="Als een betaling mislukt">
            <TextField name="graceDays" label="Dagen om alsnog te betalen" inputMode="numeric" wide defaultValue={graceDays} description="Zolang houdt een bedrijf het pakket. Het krijgt meteen een mail, halverwege een herinnering en op de laatste dag nog een. Daarna geldt het gratis pakket. Vul 0 in om het pakket meteen te stoppen." error={errors.graceDays} />
          </FormSection>
          <FormSection title="Losse modules, prijs per jaar">
            {modules.map((item) => (
              <div key={item.key} className="contents">
                <TextField name={`price.${item.key}`} label={item.name} inputMode="decimal" wide defaultValue={centsInput(item.yearPrice)} description={item.description} error={errors[`price.${item.key}`]} />
                <SwitchField name={`sale.${item.key}`} label={`${item.name} is te koop`} description="Nog niet gebouwd. Laat dit uit tot de module klaar is." defaultChecked={item.isForSale} />
              </div>
            ))}
          </FormSection>
        </>
      )}
    </SettingsForm>
  );
}
