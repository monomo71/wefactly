"use client";

import { useState } from "react";
import Link from "next/link";

import { FormSection, SelectField, SwitchField, TextField } from "@/components/template/form";
import { HelpSteps } from "@/components/template/help-steps";
import { SettingsForm } from "@/components/template/settings-form";
import { Button } from "@/components/ui/button";

import { saveBackupSettings } from "./actions";

type BackupSettingsFormProps = {
  settings: {
    automatic: boolean;
    hour: number;
    keepDaily: number;
    keepWeekly: number;
    keepMonthly: number;
    remoteEnabled: boolean;
    remoteEndpoint: string;
    remoteRegion: string;
    remoteBucket: string;
    remoteFolder: string;
    remoteKeyId: string;
  };
  hasSecret: boolean;
};

const hours = Array.from({ length: 24 }, (_, hour) => ({ value: String(hour), label: `${hour}:00 uur` }));

export function BackupSettingsForm({ settings, hasSecret }: BackupSettingsFormProps) {
  const [hasRemote, setHasRemote] = useState(settings.remoteEnabled);
  return (
    <SettingsForm
      title="Instellingen voor back-ups"
      description="Wanneer, hoeveel en waar"
      canEdit
      action={saveBackupSettings}
      extraActions={<Button size="sm" variant="outline" nativeButton={false} render={<Link href="/beheer/back-ups" />}>Terug</Button>}
    >
      {(errors) => (
        <>
          <FormSection title="Automatisch">
            <SwitchField name="automatic" label="Elke nacht een back-up maken" description="Met controle in een proefdatabase. Stond de server uit, dan gebeurt het zodra hij weer aanstaat." defaultChecked={settings.automatic} />
            <SelectField name="hour" label="Vanaf" options={hours} defaultValue={String(settings.hour)} error={errors.hour} />
          </FormSection>
          <FormSection title="Hoeveel blijven er bewaard">
            <TextField name="keepDaily" label="Dagen" inputMode="numeric" defaultValue={settings.keepDaily} description="Van elk van deze laatste dagen één." error={errors.keepDaily} />
            <TextField name="keepWeekly" label="Weken" inputMode="numeric" defaultValue={settings.keepWeekly} description="Van elk van deze laatste weken de nieuwste." error={errors.keepWeekly} />
            <TextField name="keepMonthly" label="Maanden" inputMode="numeric" defaultValue={settings.keepMonthly} description="Van elk van deze laatste maanden de nieuwste." error={errors.keepMonthly} />
            <p className="self-end text-xs text-muted-foreground">Back-ups die je zelf maakt of importeert, blijven staan tot je ze verwijdert. De back-up van vóór het terugzetten blijft 30 dagen.</p>
          </FormSection>
          <FormSection title="Kopie op een andere plek">
            <SwitchField
              name="remoteEnabled"
              label="Elke back-up ook in online opslag bewaren"
              description="Werkt met elke opslag die S3 ondersteunt, zoals Hetzner, Scaleway, OVH, Backblaze, Cloudflare R2 of Amazon."
              defaultChecked={settings.remoteEnabled}
              onCheckedChange={setHasRemote}
            />
            {hasRemote && (
              <>
                <HelpSteps
                  title="Zo stel je het in"
                  steps={[
                    "Neem opslag bij een andere partij dan waar weFactly draait. Kies een datacenter in Europa.",
                    "Maak daar een bucket aan. Zet hem op privé, zodat niemand anders erbij kan.",
                    "Maak een toegangssleutel die alleen in deze bucket mag lezen, schrijven en verwijderen.",
                    "Vul hieronder het adres (endpoint), de regio en de sleutel in. Bij Opslaan wordt de verbinding meteen getest.",
                  ]}
                  note="In de kopie staan de gegevens van alle bedrijven. Sluit daarom een verwerkersovereenkomst met de aanbieder. weFactly versleutelt de kopie niet zelf; zet versleuteling aan bij de aanbieder als dat niet al zo is."
                />
                <TextField name="remoteEndpoint" label="Adres" required type="url" placeholder="https://" autoComplete="off" defaultValue={settings.remoteEndpoint} error={errors.remoteEndpoint} />
                <TextField name="remoteRegion" label="Regio" autoComplete="off" defaultValue={settings.remoteRegion} description="Bijvoorbeeld eu-central-1. Laat leeg als je aanbieder er geen heeft." error={errors.remoteRegion} />
                <TextField name="remoteBucket" label="Bucket" required autoComplete="off" defaultValue={settings.remoteBucket} error={errors.remoteBucket} />
                <TextField name="remoteFolder" label="Map" autoComplete="off" defaultValue={settings.remoteFolder} description="Gebruik per installatie van weFactly een eigen map." error={errors.remoteFolder} />
                <TextField name="remoteKeyId" label="Sleutel-id" required autoComplete="off" defaultValue={settings.remoteKeyId} error={errors.remoteKeyId} />
                <TextField name="remoteSecret" label="Geheime sleutel" required={!hasSecret} type="password" autoComplete="new-password" description={hasSecret ? "Laat leeg om de bewaarde sleutel te houden." : undefined} error={errors.remoteSecret} />
              </>
            )}
          </FormSection>
        </>
      )}
    </SettingsForm>
  );
}
