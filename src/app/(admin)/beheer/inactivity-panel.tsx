"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { FormSection, TextField } from "@/components/template/form";
import { FormPanel } from "@/components/template/form-panel";
import { HelpSteps } from "@/components/template/help-steps";
import type { FormResult } from "@/lib/form-result";

import { saveInactivitySettings } from "./actions";

type InactivityPanelProps = { open: boolean; onOpenChange: (open: boolean) => void; months: number; days: number };

/** Wanneer een bedrijf dat niet wordt gebruikt bericht krijgt. Geef een nieuwe `key` mee bij elk openen. */
export function InactivityPanel({ open, onOpenChange, months, days }: InactivityPanelProps) {
  const [result, setResult] = useState<FormResult>({ ok: true });
  const [pending, startTransition] = useTransition();
  const errors = result.ok ? {} : (result.errors ?? {});

  function save(data: FormData) {
    startTransition(async () => {
      const next = await saveInactivitySettings(Object.fromEntries(data));
      setResult(next);
      if (!next.ok) return;
      toast.success("Opgeslagen");
      onOpenChange(false);
    });
  }

  return (
    <FormPanel open={open} onOpenChange={onOpenChange} title="Lang niet gebruikt" description="Bedrijven waar niemand meer inlogt" pending={pending} error={result.ok ? undefined : result.message} onSubmit={save}>
      <FormSection title="Bericht sturen">
        <TextField name="inactiveMonths" label="Na hoeveel maanden" inputMode="numeric" defaultValue={months} description="Zo lang heeft niemand van het bedrijf ingelogd. Vul 0 in om dit uit te zetten." error={errors.inactiveMonths} />
        <TextField name="inactiveResponseDays" label="Dagen om te reageren" inputMode="numeric" defaultValue={days} description="Zo lang wacht weFactly op het bedrijf." error={errors.inactiveResponseDays} />
        <HelpSteps
          title="Zo werkt het"
          steps={[
            "De eigenaars krijgen een mail met de vraag of ze het bedrijf willen houden.",
            "Eén keer inloggen is genoeg. Dan begint de telling opnieuw.",
            "Logt er niemand in, dan krijg jij een mail. Het bedrijf krijgt hier de status Geen reactie.",
            "Jij kiest dan Bewaren of Verwijderen. Er verdwijnt nooit iets vanzelf.",
          ]}
          note="Bedrijven met een betaald pakket, gepauzeerde bedrijven en bedrijven van een beheerder krijgen geen bericht."
        />
      </FormSection>
    </FormPanel>
  );
}
