"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { FormSection, SwitchField, TextField } from "@/components/template/form";
import { FormPanel } from "@/components/template/form-panel";
import { HelpSteps } from "@/components/template/help-steps";
import { ReasonField } from "@/components/template/reason-field";
import type { FormResult } from "@/lib/form-result";
import { reasons } from "@/lib/reasons";

import { announceOrganizationDeletion, deleteOrganizationForGood } from "./actions";

type PanelProps = { open: boolean; onOpenChange: (open: boolean) => void; organization: { id: string; name: string } };

const MAIL_FAILED = "De mail aan de eigenaar is niet verstuurd. Controleer E-mail in Beheer.";

/** Stap 1: aankondigen. Er verdwijnt nog niets. Geef een nieuwe `key` mee bij elk openen. */
export function AnnounceDeletionPanel({ open, onOpenChange, organization, today, defaultDate }: PanelProps & { today: string; defaultDate: string }) {
  const [result, setResult] = useState<FormResult>({ ok: true });
  const [pending, startTransition] = useTransition();
  const errors = result.ok ? undefined : result.errors;

  function submit(data: FormData) {
    startTransition(async () => {
      const next = await announceOrganizationDeletion(organization.id, { deleteOn: String(data.get("deleteOn") ?? ""), reason: String(data.get("reason") ?? "") });
      if (!next.ok) return setResult(next);
      if (next.mail === "failed") toast.warning(`Het verwijderen is aangekondigd. ${MAIL_FAILED}`);
      else toast.success("Aangekondigd. De eigenaar heeft een mail gekregen.");
      onOpenChange(false);
    });
  }

  return (
    <FormPanel open={open} onOpenChange={onOpenChange} title={organization.name} description="Bedrijf verwijderen" submitLabel="Aankondigen" pending={pending} error={result.ok ? undefined : result.message} onSubmit={submit}>
      <FormSection title="Wat gebeurt er">
        <HelpSteps
          title="Er wordt nu nog niets verwijderd"
          steps={[
            "De eigenaars krijgen een mail met de reden en de einddatum.",
            "Vanaf nu kan het bedrijf alleen nog inloggen om de administratie te downloaden.",
            "De eigenaars krijgen 14 dagen, 7 dagen en 1 dag vooraf een herinnering.",
            "Vanaf de einddatum kun jij het bedrijf definitief verwijderen. Je krijgt daar een mail over; het gaat nooit vanzelf.",
          ]}
          note="Tot je het bedrijf definitief verwijdert, kun je alles terugdraaien."
        />
      </FormSection>
      <FormSection title="Aankondiging">
        <TextField name="deleteOn" label="Einddatum" type="date" required min={today} defaultValue={defaultDate} description="Geef het bedrijf liefst minstens 14 dagen. Kies vandaag als het meteen weg mag." error={errors?.deleteOn} />
        <ReasonField reasons={reasons.deletion} description="Het bedrijf leest deze tekst op het scherm en in de mail." error={errors?.reason} />
      </FormSection>
    </FormPanel>
  );
}

/** Laatste stap: echt verwijderen. Geef een nieuwe `key` mee bij elk openen. */
export function DeleteForGoodPanel({ open, onOpenChange, organization, orphans, hasDownloaded }: PanelProps & { orphans: number; hasDownloaded: boolean }) {
  const [result, setResult] = useState<FormResult>({ ok: true });
  const [pending, startTransition] = useTransition();
  const errors = result.ok ? undefined : result.errors;

  function submit(data: FormData) {
    startTransition(async () => {
      const next = await deleteOrganizationForGood(organization.id, {
        name: String(data.get("name") ?? ""),
        password: String(data.get("password") ?? ""),
        removeUsers: data.has("removeUsers"),
        cleanBackups: data.has("cleanBackups"),
      });
      if (!next.ok) return setResult(next);
      if (next.mail === "failed") toast.warning(`${organization.name} is verwijderd. ${MAIL_FAILED}`);
      else toast.success(`${organization.name} is verwijderd. De eigenaar heeft een laatste mail gekregen.`);
      onOpenChange(false);
    });
  }

  return (
    <FormPanel open={open} onOpenChange={onOpenChange} title={organization.name} description="Definitief verwijderen" submitLabel="Definitief verwijderen" pending={pending} error={result.ok ? undefined : result.message} onSubmit={submit}>
      <FormSection title="Wat verdwijnt er">
        <HelpSteps
          title="Dit kun je niet terugdraaien"
          steps={["Alle klanten, producten, offertes, facturen, betalingen en instellingen van dit bedrijf.", "Het logo, de afbeeldingen en de verstuurde pdf's.", "Betaallinks in facturen die al bij klanten liggen, werken niet meer."]}
          note={hasDownloaded ? "Het bedrijf heeft na de aankondiging de administratie gedownload." : "Let op: het bedrijf heeft na de aankondiging nog niets gedownload."}
        />
        {orphans > 0 && (
          <SwitchField
            name="removeUsers"
            label={orphans === 1 ? "Ook het account van 1 gebruiker verwijderen" : `Ook de accounts van ${orphans} gebruikers verwijderen`}
            description="Het gaat alleen om gebruikers die bij geen enkel ander bedrijf horen."
            defaultChecked
          />
        )}
        <SwitchField
          name="cleanBackups"
          label="Ook uit alle back-ups halen"
          description="Andere bedrijven blijven gewoon in de back-ups staan. Zet je dit uit, dan verdwijnen de gegevens pas als de back-ups verlopen. Kopieën die je zelf hebt gedownload, blijven bestaan."
          defaultChecked
        />
      </FormSection>
      <FormSection title="Bevestigen">
        <TextField name="name" label="Naam van het bedrijf" required autoComplete="off" description={`Typ precies: ${organization.name}`} error={errors?.name} />
        <TextField name="password" label="Je wachtwoord" type="password" autoComplete="current-password" required error={errors?.password} />
      </FormSection>
    </FormPanel>
  );
}
