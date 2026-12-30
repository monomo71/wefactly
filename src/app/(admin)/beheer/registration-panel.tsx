"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { FormSection, SwitchField } from "@/components/template/form";
import { FormPanel } from "@/components/template/form-panel";

import { saveRegistration } from "./actions";

type RegistrationPanelProps = { open: boolean; onOpenChange: (open: boolean) => void; isRegistrationOpen: boolean };

/** Of iedereen een account mag maken. Geef een nieuwe `key` mee bij elk openen. */
export function RegistrationPanel({ open, onOpenChange, isRegistrationOpen }: RegistrationPanelProps) {
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  function save(data: FormData) {
    startTransition(async () => {
      const result = await saveRegistration(data.get("registrationOpen") === "on");
      if (!result.ok) return setError(result.message);
      toast.success("Opgeslagen");
      onOpenChange(false);
    });
  }

  return (
    <FormPanel open={open} onOpenChange={onOpenChange} title="Registreren" description="Wie een account mag maken" pending={pending} error={error} onSubmit={save}>
      <FormSection title="Nieuwe accounts">
        <SwitchField
          name="registrationOpen"
          label="Iedereen mag registreren"
          description="Staat dit uit, dan zien bezoekers dat registreren binnenkort kan. Wie een uitnodiging van een bedrijf heeft, kan wel een account maken. Bestaande gebruikers merken er niets van."
          defaultChecked={isRegistrationOpen}
        />
      </FormSection>
    </FormPanel>
  );
}
