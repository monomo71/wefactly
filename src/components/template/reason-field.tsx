"use client";

import { useState } from "react";

import { SelectField, TextareaField } from "@/components/template/form";
import type { Reason } from "@/lib/reasons";

const OWN = "";

type ReasonFieldProps = { reasons: Reason[]; defaultValue?: string; description: string; error?: string };

/** Reden die een bedrijf te lezen krijgt: een vaste tekst kiezen, of zelf schrijven. Geef een andere `key` mee als de vaste redenen wisselen. */
export function ReasonField({ reasons, defaultValue = "", description, error }: ReasonFieldProps) {
  const [text, setText] = useState(defaultValue);
  const [choice, setChoice] = useState(() => reasons.find((item) => item.text === defaultValue)?.title ?? OWN);

  function choose(title: string) {
    setChoice(title);
    setText(reasons.find((item) => item.title === title)?.text ?? "");
  }

  return (
    <>
      <SelectField
        name="standardReason"
        label="Kies een reden"
        options={[{ value: OWN, label: "Zelf een reden schrijven" }, ...reasons.map(({ title }) => ({ value: title, label: title }))]}
        value={choice}
        onValueChange={choose}
        description="Je kunt de tekst hieronder nog aanpassen."
        wide
      />
      <TextareaField name="reason" label="Reden" required rows={4} value={text} onChange={(event) => setText(event.target.value)} description={description} error={error} />
    </>
  );
}
