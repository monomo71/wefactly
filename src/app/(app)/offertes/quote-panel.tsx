"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { ComboboxField } from "@/components/template/combobox-field";
import { FormSection, TextareaField, TextField } from "@/components/template/form";
import { FormPanel } from "@/components/template/form-panel";
import { type EditableLine, LinesField, toEditableLines, toLineValues } from "@/components/template/lines-field";
import type { DocumentOptions } from "@/lib/document-lines";
import { type FormResult, withoutErrors } from "@/lib/form-result";

import { saveQuote } from "./actions";
import type { Quote, QuoteCopy } from "./quote";

type QuotePanelProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Na "Opslaan en versturen". Het concept is dan opgeslagen. */
  onSend: (id: string) => void;
  quote: Quote | null;
  /** Inhoud voor een nieuwe offerte die lijkt op een bestaande. */
  copy: QuoteCopy | null;
  options: DocumentOptions;
  defaults: { vatRate: number; validUntil: string };
  today: string;
};

export function QuotePanel({ open, onOpenChange, onSend, quote, copy, options, defaults, today }: QuotePanelProps) {
  const source = quote ?? copy;
  const [customerId, setCustomerId] = useState(source?.customerId ?? "");
  const [lines, setLines] = useState<EditableLine[]>(() => toEditableLines(source?.lines ?? []));
  const [result, setResult] = useState<FormResult>({ ok: true });
  const [pending, startTransition] = useTransition();
  const errors = result.ok ? {} : (result.errors ?? {});

  function save(data: FormData, thenSend: boolean) {
    startTransition(async () => {
      const text = (name: string) => String(data.get(name) ?? "");
      const next = await saveQuote(quote?.id ?? null, {
        customerId,
        quoteDate: text("quoteDate"),
        validUntil: text("validUntil"),
        reference: text("reference"),
        notes: text("notes"),
        lines: toLineValues(lines),
      });
      setResult(next);
      if (!next.ok) {
        if (next.errors) toast.error("Controleer de gemarkeerde velden.");
        return;
      }
      toast.success(quote ? "Offerte bijgewerkt" : "Offerte opgeslagen als concept");
      onOpenChange(false);
      if (thenSend) onSend(next.id);
    });
  }

  return (
    <FormPanel
      open={open}
      onOpenChange={onOpenChange}
      title={quote ? "Offerte bewerken" : "Nieuwe offerte"}
      description={quote ? quote.number : copy ? `Kopie van ${copy.label}, nog niet opgeslagen` : "Het offertenummer volgt bij het opslaan"}
      submitLabel="Concept opslaan"
      extraSubmitLabel="Opslaan en versturen"
      pending={pending}
      error={result.ok ? undefined : result.message}
      onSubmit={save}
    >
      <FormSection title="Offerte">
        <ComboboxField
          label="Klant"
          required
          wide
          placeholder="Zoek een klant"
          options={options.customers.map((customer) => ({ value: customer.id, label: `${customer.name} (${customer.number})` }))}
          value={customerId}
          onValueChange={(id) => {
            setCustomerId(id);
            setResult((current) => withoutErrors(current, "customerId"));
          }}
          error={errors.customerId}
        />
        <TextField name="quoteDate" label="Offertedatum" type="date" required defaultValue={quote?.quoteDate ?? today} error={errors.quoteDate} />
        <TextField name="validUntil" label="Geldig tot en met" type="date" required defaultValue={quote?.validUntil ?? defaults.validUntil} error={errors.validUntil} />
        <TextField name="reference" label="Referentie van de klant" description="Gaat mee naar de factuur." defaultValue={quote?.reference} error={errors.reference} />
      </FormSection>
      <FormSection title="Regels">
        <LinesField
          lines={lines}
          onChange={(next, changed) => {
            setLines(next);
            setResult((current) => withoutErrors(current, changed));
          }}
          products={options.products}
          units={options.units}
          defaultVatRate={defaults.vatRate}
          errors={errors}
        />
      </FormSection>
      <FormSection title="Tekst op de offerte">
        <TextareaField name="notes" label="Opmerking" description="Staat onder de totalen, voor de klant zichtbaar. Gaat niet mee naar de factuur." defaultValue={source?.notes} error={errors.notes} />
      </FormSection>
    </FormPanel>
  );
}
