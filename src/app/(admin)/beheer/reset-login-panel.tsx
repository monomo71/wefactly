"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { FormSection, SelectField, SwitchField, TextField } from "@/components/template/form";
import { FormPanel } from "@/components/template/form-panel";
import { HelpSteps } from "@/components/template/help-steps";
import type { FormResult } from "@/lib/form-result";

import { resetLogin } from "./actions";

type ResetLoginPanelProps = { open: boolean; onOpenChange: (open: boolean) => void; organization: { id: string; name: string }; users: { userId: string; name: string; email: string }[] };

/** Voor een gebruiker die zijn telefoon en herstelcodes kwijt is. Geef een nieuwe `key` mee bij elk openen. */
export function ResetLoginPanel({ open, onOpenChange, organization, users }: ResetLoginPanelProps) {
  const [result, setResult] = useState<FormResult>({ ok: true });
  const [pending, startTransition] = useTransition();

  function reset(data: FormData) {
    startTransition(async () => {
      const next = await resetLogin(organization.id, { userId: String(data.get("userId")), isChecked: data.has("isChecked"), password: String(data.get("password")) });
      setResult(next);
      if (!next.ok) return;
      toast.success("Deze gebruiker kan opnieuw beginnen en heeft een mail gekregen");
      onOpenChange(false);
    });
  }

  return (
    <FormPanel open={open} onOpenChange={onOpenChange} title={organization.name} description="Inloggen herstellen" submitLabel="Herstellen" pending={pending} error={result.ok ? undefined : result.message} onSubmit={reset}>
      <FormSection title="Gebruiker">
        <SelectField name="userId" label="Wie kan niet meer inloggen?" defaultValue={users[0]?.userId} options={users.map((user) => ({ value: user.userId, label: `${user.name} (${user.email})` }))} wide />
        <HelpSteps
          title="Controleer eerst wie je spreekt"
          steps={["Bel het bedrijf op het nummer dat in weFactly staat, niet op een nummer uit de mail.", "Vraag naar iets dat alleen het bedrijf weet, zoals het nummer van de laatste factuur."]}
          note="Zich voordoen als klant is een bekende truc om binnen te komen. Na het herstellen is alleen het wachtwoord nog nodig, tot de gebruiker een nieuwe app koppelt."
        />
        <SwitchField name="isChecked" label="Ik heb gecontroleerd wie dit is" />
        <TextField name="password" label="Je eigen wachtwoord" type="password" autoComplete="current-password" required error={result.ok ? undefined : result.errors?.password} />
      </FormSection>
    </FormPanel>
  );
}
