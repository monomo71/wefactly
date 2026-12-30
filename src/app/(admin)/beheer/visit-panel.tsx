"use client";

import { useState, useTransition } from "react";

import { FormSection, SwitchField } from "@/components/template/form";
import { FormPanel } from "@/components/template/form-panel";
import { HelpSteps } from "@/components/template/help-steps";
import { ReasonField } from "@/components/template/reason-field";
import type { FormResult } from "@/lib/form-result";
import { reasons } from "@/lib/reasons";

import { visitOrganization } from "./actions";

type VisitPanelProps = { open: boolean; onOpenChange: (open: boolean) => void; organization: { id: string; name: string } };

/** Als beheerder inloggen bij een bedrijf. Geef een nieuwe `key` mee bij elk openen. */
export function VisitPanel({ open, onOpenChange, organization }: VisitPanelProps) {
  const [result, setResult] = useState<FormResult>({ ok: true });
  const [pending, startTransition] = useTransition();

  function start(data: FormData) {
    startTransition(async () => {
      // Lukt het, dan gaat de browser meteen naar het bedrijf.
      setResult(await visitOrganization(organization.id, { reason: String(data.get("reason") ?? ""), canEdit: data.has("canEdit") }));
    });
  }

  return (
    <FormPanel open={open} onOpenChange={onOpenChange} title={organization.name} description="Inloggen bij dit bedrijf" submitLabel="Inloggen" pending={pending} error={result.ok ? undefined : result.message} onSubmit={start}>
      <FormSection title="Meekijken">
        <ReasonField reasons={reasons.visit} description="Het bedrijf leest deze tekst op het scherm." error={result.ok ? undefined : result.errors?.reason} />
        <SwitchField name="canEdit" label="Ik wil ook iets kunnen wijzigen" description="Laat dit uit als je alleen wilt kijken. Dan kun je niet per ongeluk iets aanpassen of versturen." />
        <HelpSteps
          title="Zo werkt het"
          steps={[
            "Je ziet weFactly zoals de eigenaar van dit bedrijf.",
            "Iedereen die daar is ingelogd ziet meteen dat een beheerder van weFactly meekijkt, met de reden.",
            "Het bedrijf kan later terugzien wanneer je hebt ingelogd.",
            "Na een uur stopt het vanzelf. Eerder stoppen kan met de knop bovenaan.",
          ]}
          note="Gebruikers beheren en de administratie downloaden kan zo niet. Downloaden doe je in Beheer, bij het bedrijf zelf."
        />
      </FormSection>
    </FormPanel>
  );
}
