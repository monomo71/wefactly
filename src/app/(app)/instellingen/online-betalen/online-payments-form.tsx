"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/template/confirm-dialog";
import { FormSection, SwitchField, TextField } from "@/components/template/form";
import { HelpSteps } from "@/components/template/help-steps";
import { SettingsForm } from "@/components/template/settings-form";
import { StatusPill } from "@/components/template/status-pill";
import { Button } from "@/components/ui/button";

import { removeMollie, saveMollie } from "./actions";

type OnlinePaymentsFormProps = { account: { isTest: boolean; thankCustomer: boolean } | null; methods: string[]; problem: string; canEdit: boolean };

export function OnlinePaymentsForm({ account, methods, problem, canEdit }: OnlinePaymentsFormProps) {
  const [removeOpen, setRemoveOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  return (
    <>
      <SettingsForm
        title="Online betalen"
        description="Klanten betalen een factuur via Mollie"
        canEdit={canEdit}
        action={saveMollie}
        extraActions={account && <Button variant="outline" size="sm" disabled={pending} onClick={() => setRemoveOpen(true)}>Verwijderen</Button>}
      >
        {(errors) => (
          <>
            {problem && <p role="alert" className="mb-8 border border-destructive p-4 text-sm">{problem}</p>}
            <div className="mb-8 flex flex-wrap items-center gap-3 text-sm">
              {account ? (
                <>
                  <StatusPill tone={account.isTest ? "amber" : "green"}>{account.isTest ? "Testmodus" : "Actief"}</StatusPill>
                  <span>
                    {account.isTest ? "Klanten kunnen nog niet echt betalen. Een testbetaling zet de factuur wel op betaald; dat kun je bij Facturen ongedaan maken." : methods.length > 0 && `Klanten kunnen betalen met ${methods.join(", ")}.`}
                  </span>
                </>
              ) : (
                "Online betalen staat nog uit."
              )}
            </div>
            <FormSection title="Mollie">
              <HelpSteps
                title="Zo koppel je Mollie"
                steps={[
                  <>Maak een account bij <a href="https://www.mollie.com/nl" target="_blank" rel="noreferrer">Mollie</a> en zet daar iDEAL aan.</>,
                  "Zoek in het Mollie-dashboard naar API-sleutels.",
                  "Kopieer de Live API-sleutel. Wil je eerst proberen, neem dan de Test API-sleutel.",
                  "Plak de sleutel hieronder en kies Opslaan.",
                ]}
                note="Het geld gaat rechtstreeks naar je eigen Mollie-account. Mollie rekent kosten per betaling, die betaal je zelf."
              />
              <TextField
                name="apiKey"
                label="API-sleutel"
                type="password"
                autoComplete="off"
                wide
                required={!account}
                placeholder="live_..."
                description={account ? "Laat leeg om de bewaarde sleutel te houden." : "De sleutel wordt versleuteld bewaard."}
                error={errors.apiKey}
              />
            </FormSection>
            <FormSection title="Mail">
              <p className="text-sm text-muted-foreground sm:col-span-2">
                Bij elke factuur, herinnering en aanmaning komt een knop Nu betalen met een QR-code. Per mail kun je dat uitzetten.
              </p>
              <SwitchField name="thankCustomer" label="Klant automatisch bedanken" description="Stuurt na elke online betaling een bedankmail, ook na een aanbetaling of deelbetaling." defaultChecked={account?.thankCustomer ?? true} />
            </FormSection>
          </>
        )}
      </SettingsForm>
      <ConfirmDialog
        open={removeOpen}
        onOpenChange={setRemoveOpen}
        title="Mollie verwijderen?"
        description="De knop in mails die al zijn verstuurd werkt dan niet meer. Klanten zien op de betaalpagina wel naar welke rekening ze kunnen overmaken."
        confirmLabel="Verwijderen"
        onConfirm={() => {
          setRemoveOpen(false);
          startTransition(async () => {
            const result = await removeMollie();
            if (result.ok) toast.success("Mollie is verwijderd");
            else toast.error(result.message);
          });
        }}
      />
    </>
  );
}
