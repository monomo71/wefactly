"use client";

import { FormSection, TextField } from "@/components/template/form";
import { HelpSteps } from "@/components/template/help-steps";
import { SettingsForm } from "@/components/template/settings-form";

import { saveMicrosoftApp } from "./actions";

type MicrosoftFormProps = { clientId: string; tenant: string; hasSecret: boolean; redirectUri: string };

export function MicrosoftForm({ clientId, tenant, hasSecret, redirectUri }: MicrosoftFormProps) {
  return (
    <SettingsForm title="Microsoft" description="Koppeling voor Microsoft 365 en Exchange Online" canEdit action={saveMicrosoftApp}>
      {(errors) => (
        <>
          <p className="mb-8 text-sm">
            {hasSecret ? "De koppeling is ingesteld. Iedereen kan nu bij E-mail verbinding maken met Microsoft." : "Dit stel je één keer in. Daarna kan elke klant met één knop zijn eigen Microsoft-postvak verbinden."}
          </p>
          <FormSection title="App-registratie">
            <HelpSteps
              title="Zo maak je de app-registratie"
              steps={[
                <>Open <a href="https://entra.microsoft.com/#view/Microsoft_AAD_RegisteredApps/ApplicationsListBlade" target="_blank" rel="noreferrer">App-registraties in Microsoft Entra</a> en kies Nieuwe registratie.</>,
                "Noem de app weFactly. Kies bij ondersteunde accounts: elke organisatie en persoonlijke Microsoft-accounts.",
                <>Kies bij omleidings-URI het type Web en vul in: <code className="font-medium break-all">{redirectUri}</code></>,
                "Voeg bij API-machtigingen voor Microsoft Graph de gedelegeerde machtigingen User.Read en Mail.Send toe.",
                "Maak bij Certificaten en geheimen een clientgeheim. Kopieer direct de waarde, niet de geheim-id.",
                "Vul hieronder de toepassings-id (client-id) en de waarde van het geheim in.",
              ]}
              note="Een clientgeheim verloopt. Zet de einddatum in je agenda en vul op tijd een nieuw geheim in. Laat je andere bedrijven verbinden, verifieer jezelf dan als uitgever bij Microsoft; anders kan Microsoft hun gebruikers tegenhouden."
            />
            <TextField name="microsoftClientId" label="Toepassings-id" autoComplete="off" defaultValue={clientId} error={errors.microsoftClientId} />
            <TextField name="secret" label="Clientgeheim" type="password" autoComplete="new-password" description={hasSecret ? "Laat leeg om het bewaarde geheim te houden." : undefined} error={errors.secret} />
            <TextField name="microsoftTenant" label="Tenant" defaultValue={tenant} description="Laat op common staan, tenzij de app alleen voor je eigen bedrijf is. Vul dan je tenant-id in." error={errors.microsoftTenant} />
          </FormSection>
        </>
      )}
    </SettingsForm>
  );
}
