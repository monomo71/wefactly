"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/template/confirm-dialog";
import { FormSection, SelectField, TextField } from "@/components/template/form";
import { HelpSteps } from "@/components/template/help-steps";
import { Notice } from "@/components/template/notice";
import { SettingsForm } from "@/components/template/settings-form";
import { StatusPill } from "@/components/template/status-pill";
import { Button } from "@/components/ui/button";

import { removeBilling, saveBilling } from "./actions";

type BillingFormProps = { settings: { sellerId: string; isTest: boolean } | null; companies: { value: string; label: string }[]; problem: string };

export function BillingForm({ settings, companies, problem }: BillingFormProps) {
  const [removeOpen, setRemoveOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  function remove() {
    setRemoveOpen(false);
    startTransition(async () => {
      const result = await removeBilling();
      if (result.ok) toast.success("Mollie is verwijderd");
      else toast.error(result.message);
    });
  }

  return (
    <>
      <SettingsForm
        title="Betalen instellen"
        description="Klanten van weFactly betalen hun pakket aan jou"
        canEdit
        action={saveBilling}
        extraActions={
          <>
            {settings && <Button size="sm" variant="outline" disabled={pending} onClick={() => setRemoveOpen(true)}>Verwijderen</Button>}
            <Button size="sm" variant="outline" nativeButton={false} render={<Link href="/beheer/pakketten" />}>Terug</Button>
          </>
        }
      >
        {(errors) => (
          <>
            {problem && <Notice title="Betalen werkt nu niet goed">{problem}</Notice>}
            <FormSection title="Mollie van weFactly">
              <div className="flex flex-wrap items-center gap-3 text-sm sm:col-span-2">
                {settings ? (
                  <>
                    <StatusPill tone={settings.isTest ? "amber" : "green"}>{settings.isTest ? "Testmodus" : "Actief"}</StatusPill>
                    <span>{settings.isTest ? "Een testbetaling geeft een klant wel het pakket. De factuur krijgt een gewoon nummer uit je eigen bedrijf en gaat per mail naar de klant." : "Klanten kunnen zelf een pakket kiezen en betalen."}</span>
                  </>
                ) : (
                  "Klanten kunnen nog niet zelf betalen."
                )}
              </div>
              <HelpSteps
                title="Zo stel je het in"
                steps={[
                  <>Log in bij <a href="https://my.mollie.com" target="_blank" rel="noreferrer">Mollie</a> en zet iDEAL en SEPA-incasso aan. Incasso is nodig om te verlengen.</>,
                  "Kopieer de Test API-sleutel als je eerst wilt proberen, of meteen de Live API-sleutel.",
                  "Kies hieronder je eigen bedrijf. Daarin komen de klanten en de facturen voor de pakketten.",
                ]}
                note="Deze sleutel staat los van de sleutel bij Instellingen > Online betalen. Ga je van test naar live, dan vervallen de testpakketten."
              />
              <TextField
                name="apiKey"
                label="API-sleutel"
                type="password"
                autoComplete="off"
                required={!settings}
                placeholder="live_..."
                description={settings ? "Laat leeg om de bewaarde sleutel te houden." : "De sleutel wordt versleuteld bewaard."}
                error={errors.apiKey}
              />
              <SelectField name="sellerId" label="Facturen maken in" required options={companies} defaultValue={settings?.sellerId || undefined} description="Voor dit bedrijf geldt zelf geen limiet." error={errors.sellerId} />
            </FormSection>
          </>
        )}
      </SettingsForm>
      <ConfirmDialog
        open={removeOpen}
        onOpenChange={setRemoveOpen}
        title="Mollie verwijderen?"
        description="Klanten kunnen dan geen pakket meer kiezen en er wordt niets meer automatisch afgeschreven. Wat al is betaald loopt door tot het einde van de periode."
        confirmLabel="Verwijderen"
        onConfirm={remove}
      />
    </>
  );
}
