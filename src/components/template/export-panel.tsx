"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { FormSection, SelectField, TextField } from "@/components/template/form";
import { FormPanel } from "@/components/template/form-panel";
import { HelpSteps } from "@/components/template/help-steps";
import { ReasonField } from "@/components/template/reason-field";
import type { FieldErrors } from "@/lib/form-result";
import { reasons } from "@/lib/reasons";
import { startDownload } from "@/lib/start-download";

export type ExportInput = { year: string; password: string; reason: string };
export type ExportResult = { ok: true; id: string; warning?: string } | { ok: false; message: string; errors?: FieldErrors };

type ExportPanelProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  years: number[];
  /** De beheerder van weFactly geeft een reden op, die de eigenaar te lezen krijgt. */
  needsReason?: boolean;
  action: (input: ExportInput) => Promise<ExportResult>;
  onStarted: () => void;
};

/** De administratie van een bedrijf downloaden. Geef een nieuwe `key` mee bij elk openen. */
export function ExportPanel({ open, onOpenChange, title, years, needsReason = false, action, onStarted }: ExportPanelProps) {
  const [result, setResult] = useState<ExportResult | null>(null);
  const [pending, startTransition] = useTransition();
  const failed = result && !result.ok ? result : null;

  function submit(data: FormData) {
    const read = (name: string) => String(data.get(name) ?? "");
    startTransition(async () => {
      const next = await action({ year: read("year"), password: read("password"), reason: read("reason") });
      setResult(next);
      if (!next.ok) return;
      startDownload(`/api/administratie/${next.id}`);
      if (next.warning) toast.warning(next.warning);
      else toast.success("De download is gestart. Bij veel facturen duurt het even.");
      onStarted();
      onOpenChange(false);
    });
  }

  return (
    <FormPanel open={open} onOpenChange={onOpenChange} title={title} description="Administratie downloaden" submitLabel="Downloaden" pending={pending} error={failed?.message} onSubmit={submit}>
      <FormSection title="Wat wil je downloaden">
        <SelectField
          name="year"
          label="Periode"
          defaultValue="all"
          options={[{ value: "all", label: "Alles" }, ...years.map((year) => ({ value: String(year), label: String(year) }))]}
          description="Kies een jaar voor bijvoorbeeld je boekhouder."
        />
        {needsReason && (
          <>
            <HelpSteps
              title="Je downloadt gegevens van een ander bedrijf"
              steps={["Doe dit alleen als het bedrijf erom vraagt, of als het echt nodig is.", "De eigenaars krijgen een mail met de reden die je hieronder invult.", "De download staat daarna bij dit bedrijf, met je naam en de reden."]}
            />
            <ReasonField reasons={reasons.download} description="Het bedrijf leest deze tekst." error={failed?.errors?.reason} />
          </>
        )}
      </FormSection>
      <FormSection title="Bevestigen">
        <TextField name="password" label="Je wachtwoord" type="password" autoComplete="current-password" required description="Voor de zekerheid, omdat er gegevens van klanten in staan." error={failed?.errors?.password} />
      </FormSection>
    </FormPanel>
  );
}
