"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/template/confirm-dialog";
import { FormSection, SelectField, SwitchField, TextField } from "@/components/template/form";
import { HelpSteps } from "@/components/template/help-steps";
import { Notice } from "@/components/template/notice";
import { SettingsForm } from "@/components/template/settings-form";
import { Button } from "@/components/ui/button";
import type { FormResult } from "@/lib/form-result";
import type { MailAccountView } from "@/lib/mail/account";
import type { ConnectResult } from "@/lib/mail/settings";

type Provider = MailAccountView["provider"];
type Security = MailAccountView["security"];

const providers: { value: Provider; label: string }[] = [
  { value: "other", label: "Eigen mailserver of provider" },
  { value: "google", label: "Gmail of Google Workspace" },
  { value: "microsoft", label: "Microsoft 365, Exchange Online of Outlook.com" },
];
const securities: { value: Security; label: string }[] = [
  { value: "tls", label: "SSL/TLS (meestal poort 465)" },
  { value: "starttls", label: "STARTTLS (meestal poort 587)" },
  { value: "none", label: "Geen (alleen in je eigen netwerk)" },
];

const microsoftResults: Record<string, string> = {
  geweigerd: "Je hebt bij Microsoft geen toestemming gegeven. Er is niets gewijzigd.",
  toestemming: "Jullie Microsoft-beheerder moet weFactly eerst goedkeuren. Vraag de beheerder om hier zelf verbinding te maken of de app toe te staan.",
  verlopen: "Het verbinden duurde te lang of is onderbroken. Probeer het opnieuw.",
  mislukt: "Verbinden met Microsoft lukte niet. Probeer het opnieuw. Blijft het misgaan, vraag dan de beheerder van weFactly om de Microsoft-koppeling te controleren.",
};

type MailSettingsProps = {
  title?: string;
  description: string;
  /** Voor nieuwsbrieven: andere uitleg, een antwoordadres en geen kopie naar jezelf. */
  isNewsletter?: boolean;
  account: MailAccountView | null;
  /** Domein van de afzender, als dat niet bestaat. */
  missingDomain?: string | null;
  canEdit: boolean;
  /** Afzendernaam zolang er nog niets is ingesteld. */
  defaultName: string;
  testAddress: string;
  microsoftReady: boolean;
  /** Uitkomst na terugkeer van Microsoft. */
  microsoftResult?: string;
  actions: {
    save: (values: Record<string, FormDataEntryValue>) => Promise<FormResult>;
    test: () => Promise<FormResult>;
    remove: () => Promise<FormResult>;
    connect: () => Promise<ConnectResult>;
  };
  /** Extra blok onderaan, alleen zichtbaar als er iets op te slaan is. */
  children?: React.ReactNode;
};

/** Instellingen voor e-mail, voor een organisatie en voor weFactly zelf. */
export function MailSettings({ title = "E-mail", description, isNewsletter = false, account, missingDomain, canEdit, defaultName, testAddress, microsoftReady, microsoftResult, actions, children }: MailSettingsProps) {
  const [provider, setProvider] = useState<Provider>(account?.provider ?? "other");
  const [removeOpen, setRemoveOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const saved = account?.provider === provider ? account : null;
  const isConnected = saved?.provider === "microsoft";
  const canSave = provider !== "microsoft" || isConnected;
  const notice = microsoftResult === "verbonden" ? undefined : microsoftResults[microsoftResult ?? ""];

  function run(action: () => Promise<FormResult>, done: string) {
    startTransition(async () => {
      const result = await action();
      if (result.ok) toast.success(done);
      else toast.error(result.message, { duration: 15_000 });
    });
  }

  function connect() {
    startTransition(async () => {
      const result = await actions.connect();
      if (result.ok) window.location.assign(result.url);
      else toast.error(result.message, { duration: 15_000 });
    });
  }

  return (
    <>
      <SettingsForm
        title={title}
        description={description}
        canEdit={canEdit}
        canSave={canSave}
        action={actions.save}
        extraActions={
          account && (
            <>
              <Button variant="outline" size="sm" disabled={pending} onClick={() => setRemoveOpen(true)}>Verwijderen</Button>
              <Button variant="outline" size="sm" disabled={pending} onClick={() => run(actions.test, `Testmail verstuurd naar ${testAddress}`)}>Testmail sturen</Button>
            </>
          )
        }
      >
        {(errors) => (
          <>
            {notice && <p role="alert" className="mb-8 border border-destructive p-4 text-sm">{notice}</p>}
            <p className="mb-8 text-sm">
              {account ? <>Er wordt verstuurd vanaf <strong>{account.fromEmail}</strong>.</> : isNewsletter ? "Er is nog geen eigen verzendadres. Nieuwsbrieven gaan nu via het gewone postvak van weFactly." : "Er is nog geen e-mail ingesteld."}
            </p>

            {missingDomain && (
              <div className="mb-8">
                <Notice title={`Het domein ${missingDomain} bestaat niet`}>Gmail en andere mailprogramma&apos;s weigeren mail van een domein dat niet bestaat, vaak zonder dat je dat hier ziet. Kies een afzender met een domein dat van jou is, of registreer dit domein eerst.</Notice>
              </div>
            )}

            <FormSection title="Verzenden">
              <SelectField name="provider" label="Soort mail" required wide options={providers} value={provider} onValueChange={(value) => setProvider(value as Provider)} />

              {provider === "google" && (
                <HelpSteps
                  title="Zo maak je een app-wachtwoord bij Google"
                  steps={[
                    <>Zet bij Google eerst <a href="https://myaccount.google.com/signinoptions/twosv" target="_blank" rel="noreferrer">verificatie in twee stappen</a> aan.</>,
                    <>Open daarna <a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noreferrer">App-wachtwoorden</a>, vul als naam weFactly in en kies Maken.</>,
                    "Google toont één keer een wachtwoord van 16 letters. Kopieer het.",
                    "Plak het hieronder bij App-wachtwoord en kies Opslaan.",
                  ]}
                  note="Je gewone Google-wachtwoord werkt hier niet. weFactly verstuurt alleen en leest je mail niet. Zie je de pagina App-wachtwoorden niet, dan heeft de beheerder van jullie Google-account dit uitgezet of gebruik je alleen een beveiligingssleutel. Wijzig je later je Google-wachtwoord, maak dan een nieuw app-wachtwoord."
                />
              )}

              {provider === "other" && isNewsletter && (
                <HelpSteps
                  title="Zo stel je een verzendpartij in"
                  steps={[
                    "Maak een account bij een verzendpartij die SMTP aanbiedt.",
                    "Voeg daar je domein toe. Je krijgt een paar regels (SPF, DKIM en DMARC) om bij je domein in te vullen. Daarmee zien Gmail en Outlook dat de mail echt van jou komt.",
                    "Wacht tot de verzendpartij je domein goedkeurt.",
                    "Neem de SMTP-gegevens hieronder over, sla op en stuur een testmail.",
                  ]}
                  note="Gebruik een ander adres dan je gewone, bijvoorbeeld nieuws@jouwdomein.nl. Klaagt een lezer over een nieuwsbrief, dan komen je wachtwoordmails nog gewoon aan. Zet daarna bij Verzendingen het maximum per dag op wat je bij de verzendpartij hebt afgenomen."
                />
              )}

              {provider === "other" && !isNewsletter && (
                <HelpSteps
                  title="Welke gegevens heb je nodig?"
                  steps={[
                    "Zoek bij je provider naar de gegevens voor uitgaande mail (SMTP).",
                    "Vul de servernaam, poort en beveiliging in.",
                    "Gebruikersnaam en wachtwoord zijn meestal hetzelfde als in je mailprogramma.",
                  ]}
                  note="Gebruik je IMAP? Dat is om mail te ontvangen. Voor versturen heeft dezelfde provider een SMTP-server, vaak met een naam als smtp.voorbeeld.nl of mail.voorbeeld.nl. Een eigen Exchange-server werkt hier ook."
                />
              )}

              {provider === "microsoft" && (
                <>
                  <HelpSteps
                    title="Verbinden met Microsoft"
                    steps={[
                      "Kies de knop hieronder. Je gaat naar Microsoft.",
                      "Log in met het postvak waarmee je wilt versturen en geef toestemming.",
                      "Je komt vanzelf hier terug.",
                    ]}
                    note="weFactly krijgt alleen toestemming om te versturen en kan je mail niet lezen. In sommige bedrijven moet de Microsoft-beheerder dit eerst goedkeuren."
                  />
                  <div className="flex flex-col items-start gap-3 sm:col-span-2">
                    {microsoftReady ? (
                      <Button size="sm" variant={isConnected ? "outline" : "default"} disabled={pending || !canEdit} onClick={connect}>
                        {isConnected ? "Opnieuw verbinden" : "Verbinden met Microsoft"}
                      </Button>
                    ) : (
                      <p className="text-sm">Dit kan nog niet: de beheerder van weFactly moet de koppeling met Microsoft eerst instellen.</p>
                    )}
                  </div>
                </>
              )}
            </FormSection>

            {canSave && (
              <FormSection key={provider} title="Afzender">
                <TextField name="fromName" label="Naam van de afzender" required defaultValue={account?.fromName ?? defaultName} error={errors.fromName} />
                {provider !== "microsoft" && (
                  <TextField name="fromEmail" label={provider === "google" ? "Google-adres" : "E-mailadres van de afzender"} type="email" required defaultValue={saved?.fromEmail} error={errors.fromEmail} />
                )}
                {isNewsletter && <TextField name="replyTo" label="Antwoorden naar" type="email" description="Laat leeg als het verzendadres zelf mail kan ontvangen." defaultValue={account?.replyTo} error={errors.replyTo} />}
                {provider === "google" && (
                  <TextField name="password" label="App-wachtwoord" type="password" autoComplete="new-password" required={!saved} description={saved ? "Laat leeg om het bewaarde wachtwoord te houden." : "De 16 letters van Google."} error={errors.password} />
                )}
              </FormSection>
            )}

            {provider === "other" && (
              <FormSection title="Mailserver (SMTP)">
                <TextField name="host" label="Servernaam" required placeholder="smtp.voorbeeld.nl" defaultValue={saved?.host} error={errors.host} />
                <TextField name="port" label="Poort" required inputMode="numeric" defaultValue={saved?.port ?? 465} error={errors.port} />
                <SelectField name="security" label="Beveiliging" required options={securities} defaultValue={saved?.security ?? "tls"} error={errors.security} />
                <TextField name="username" label="Gebruikersnaam" autoComplete="off" description="Meestal je volledige e-mailadres." defaultValue={saved?.username} error={errors.username} />
                <TextField name="password" label="Wachtwoord" type="password" autoComplete="new-password" description={saved?.username ? "Laat leeg om het bewaarde wachtwoord te houden." : undefined} error={errors.password} />
                {!isNewsletter && <SwitchField name="copyToSelf" label="Kopie naar mezelf" description="Je ontvangt elke verstuurde mail ook zelf. Handig, want bij de meeste providers komt hij niet bij Verzonden." defaultChecked={saved?.copyToSelf ?? false} />}
              </FormSection>
            )}
            {canSave && children}
          </>
        )}
      </SettingsForm>
      <ConfirmDialog
        open={removeOpen}
        onOpenChange={setRemoveOpen}
        title={isNewsletter ? "Verzendadres verwijderen?" : "E-mail verwijderen?"}
        description={isNewsletter ? "De gegevens en het bewaarde wachtwoord worden gewist. Nieuwsbrieven gaan daarna weer via het gewone postvak van weFactly, ook als er nu een wordt verstuurd." : "De gegevens en het bewaarde wachtwoord worden gewist. Er kan daarna geen mail meer worden verstuurd tot je opnieuw iets instelt."}
        confirmLabel="Verwijderen"
        onConfirm={() => {
          setRemoveOpen(false);
          run(actions.remove, isNewsletter ? "Verzendadres is verwijderd" : "E-mail is verwijderd");
        }}
      />
    </>
  );
}
