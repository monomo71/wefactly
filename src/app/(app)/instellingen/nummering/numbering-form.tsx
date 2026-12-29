"use client";

import { useState } from "react";

import { FormSection, SwitchField, TextField } from "@/components/template/form";
import { SettingsForm } from "@/components/template/settings-form";
import type { FieldErrors } from "@/lib/form-result";
import { formatNumber, sequenceKinds, type SequenceFormat, type SequenceKind } from "@/lib/numbering";

import { saveNumbering } from "../actions";

const titles: Record<SequenceKind, string> = { customer: "Klanten", product: "Producten", quote: "Offertes", invoice: "Facturen" };

type NumberingFormProps = { sequences: Record<SequenceKind, SequenceFormat>; year: number; canEdit: boolean };

export function NumberingForm({ sequences, year, canEdit }: NumberingFormProps) {
  return (
    <SettingsForm title="Nummering" description="Nummerreeksen per onderdeel" canEdit={canEdit} action={saveNumbering}>
      {(errors) =>
        sequenceKinds.map((kind) => (
          <SequenceFields
            // Na het uitgeven van een nummer toont de pagina de nieuwe stand.
            key={`${kind}-${sequences[kind].nextNumber}`}
            kind={kind}
            sequence={sequences[kind]}
            year={year}
            errors={errors}
          />
        ))
      }
    </SettingsForm>
  );
}

type SequenceFieldsProps = { kind: SequenceKind; sequence: SequenceFormat; year: number; errors: FieldErrors };

function SequenceFields({ kind, sequence, year, errors }: SequenceFieldsProps) {
  const [prefix, setPrefix] = useState(sequence.prefix);
  const [digits, setDigits] = useState(String(sequence.digits));
  const [nextNumber, setNextNumber] = useState(String(sequence.nextNumber));
  const [includeYear, setIncludeYear] = useState(sequence.includeYear);
  const preview = formatNumber(
    { prefix: prefix.trim(), includeYear, digits: Math.min(8, Math.max(1, Number(digits) || 1)) },
    year,
    Math.max(1, Math.trunc(Number(nextNumber)) || 1),
  );

  return (
    <FormSection title={titles[kind]}>
      <TextField name={`${kind}.prefix`} label="Voorvoegsel" value={prefix} onChange={(event) => setPrefix(event.target.value)} error={errors[`${kind}.prefix`]} />
      <TextField name={`${kind}.digits`} label="Aantal cijfers" type="number" min={1} max={8} value={digits} onChange={(event) => setDigits(event.target.value)} error={errors[`${kind}.digits`]} />
      <TextField name={`${kind}.nextNumber`} label="Volgend nummer" type="number" min={1} value={nextNumber} onChange={(event) => setNextNumber(event.target.value)} error={errors[`${kind}.nextNumber`]} />
      <div className="flex flex-col gap-3">
        <span className="type-label text-muted-foreground">Voorbeeld</span>
        <output className="text-lg font-medium tabular-nums" aria-label={`Voorbeeld ${titles[kind].toLowerCase()}`}>{preview}</output>
      </div>
      <SwitchField
        name={`${kind}.includeYear`}
        label="Jaartal in het nummer"
        description="De reeks begint dan elk jaar opnieuw bij 1."
        defaultChecked={sequence.includeYear}
        onCheckedChange={setIncludeYear}
      />
    </FormSection>
  );
}
