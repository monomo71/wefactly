"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { FormSection, SelectField } from "@/components/template/form";
import { FormPanel } from "@/components/template/form-panel";
import { HelpSteps } from "@/components/template/help-steps";
import { ReasonField } from "@/components/template/reason-field";
import { type Access, accessLabels, type Restriction } from "@/lib/access";
import type { FormResult } from "@/lib/form-result";
import { reasons } from "@/lib/reasons";

import { changeAccess } from "./actions";

type AccessPanelProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organization: { id: string; name: string; restriction: Restriction | null } | null;
};

const effects: Record<Access, { title: string; steps: string[] }> = {
  open: { title: "Het bedrijf kan alles weer gebruiken", steps: ["Alle gegevens zijn er nog.", "Automatische herinneringen gaan weer verder, als het bedrijf die aan had staan."] },
  paused: {
    title: "Het bedrijf kan alleen nog bekijken",
    steps: ["Inloggen, bekijken en een back-up van de administratie downloaden kan nog.", "Iets nieuws maken, wijzigen of versturen kan niet.", "Automatische herinneringen staan stil.", "Betaallinks in verstuurde facturen blijven werken."],
  },
  blocked: {
    title: "Niemand van het bedrijf kan er nog in",
    steps: ["Iedereen ziet alleen een pagina met de reden.", "Automatische herinneringen staan stil.", "Betaallinks in verstuurde facturen werken niet meer.", "Er wordt niets verwijderd."],
  },
};

/** Toegang van een bedrijf: open, gepauzeerd of geblokkeerd. Geef een nieuwe `key` mee bij elk openen. */
export function AccessPanel({ open, onOpenChange, organization }: AccessPanelProps) {
  const restriction = organization?.restriction;
  const current = restriction && restriction.kind !== "closing" ? { ...restriction, kind: restriction.kind } : null;
  const [access, setAccess] = useState<Access>(current?.kind ?? "open");
  const [result, setResult] = useState<FormResult>({ ok: true });
  const [pending, startTransition] = useTransition();
  const { title, steps } = effects[access];

  function save(data: FormData) {
    if (!organization) return;
    startTransition(async () => {
      const next = await changeAccess(organization.id, { access, reason: String(data.get("reason") ?? "") });
      if (!next.ok) return setResult(next);
      if (next.mail === "failed") toast.warning("Opgeslagen, maar de mail aan de eigenaar is niet verstuurd. Controleer E-mail in Beheer.");
      else toast.success(next.mail === "sent" ? "Opgeslagen. De eigenaar heeft een mail gekregen." : "Er is niets gewijzigd");
      onOpenChange(false);
    });
  }

  return (
    <FormPanel open={open} onOpenChange={onOpenChange} title={organization?.name ?? "Bedrijf"} description="Pauzeren of blokkeren" pending={pending} error={result.ok ? undefined : result.message} onSubmit={save}>
      <FormSection title="Wat kan het bedrijf">
        <SelectField name="access" label="Toegang" options={Object.entries(accessLabels).map(([value, label]) => ({ value, label }))} value={access} onValueChange={(value) => setAccess(value as Access)} />
        <HelpSteps title={title} steps={steps} note="De eigenaars van het bedrijf krijgen hierover een mail. De tekst daarvan pas je aan bij Mailteksten." />
        {access !== "open" && (
          <ReasonField
            key={access}
            reasons={reasons[access]}
            defaultValue={current?.reason}
            description="Het bedrijf leest deze tekst op het scherm en in de mail. Schrijf erbij wat ze kunnen doen om verder te gaan."
            error={result.ok ? undefined : result.errors?.reason}
          />
        )}
      </FormSection>
    </FormPanel>
  );
}
