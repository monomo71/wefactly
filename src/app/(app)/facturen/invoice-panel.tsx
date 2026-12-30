"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { ComboboxField } from "@/components/template/combobox-field";
import { FormSection, TextareaField, TextField } from "@/components/template/form";
import { FormPanel } from "@/components/template/form-panel";
import { type EditableLine, LinesField, toEditableLines, toLineValues } from "@/components/template/lines-field";
import type { DocumentOptions } from "@/lib/document-lines";
import { type FormResult, withoutErrors } from "@/lib/form-result";

import { saveInvoice } from "./actions";
import type { Invoice, InvoiceCopy } from "./invoice";

type InvoicePanelProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Na "Opslaan en versturen". Het concept is dan opgeslagen. */
  onSend: (id: string) => void;
  invoice: Invoice | null;
  /** Inhoud voor een nieuwe factuur die lijkt op een bestaande. */
  copy: InvoiceCopy | null;
  options: DocumentOptions;
  defaults: { vatRate: number; paymentTermDays: number };
  today: string;
};

export function InvoicePanel({ open, onOpenChange, onSend, invoice, copy, options, defaults, today }: InvoicePanelProps) {
  const source = invoice ?? copy;
  const [customerId, setCustomerId] = useState(source?.customerId ?? "");
  const [paymentTermDays, setPaymentTermDays] = useState(String(source?.paymentTermDays ?? defaults.paymentTermDays));
  const [depositPercent, setDepositPercent] = useState(String(source?.depositPercent ?? ""));
  const [lines, setLines] = useState<EditableLine[]>(() => toEditableLines(source?.lines ?? []));
  const [result, setResult] = useState<FormResult>({ ok: true });
  const [pending, startTransition] = useTransition();
  const errors = result.ok ? {} : (result.errors ?? {});
  const isCredit = Boolean(invoice?.creditsInvoiceId);
  const noun = isCredit ? "Creditfactuur" : "Factuur";

  function changeLines(next: EditableLine[], changed: string) {
    setLines(next);
    setResult((current) => withoutErrors(current, changed));
  }

  function chooseCustomer(id: string) {
    setCustomerId(id);
    setResult((current) => withoutErrors(current, "customerId"));
    const customer = options.customers.find((item) => item.id === id);
    if (customer) setPaymentTermDays(String(customer.paymentTermDays ?? defaults.paymentTermDays));
  }

  function save(data: FormData, thenSend: boolean) {
    startTransition(async () => {
      const text = (name: string) => String(data.get(name) ?? "");
      const next = await saveInvoice(invoice?.id ?? null, {
        customerId,
        invoiceDate: text("invoiceDate"),
        deliveryDate: text("deliveryDate"),
        paymentTermDays,
        depositPercent,
        depositTermDays: text("depositTermDays"),
        reference: text("reference"),
        notes: text("notes"),
        lines: toLineValues(lines),
      });
      setResult(next);
      if (!next.ok) {
        if (next.errors) toast.error("Controleer de gemarkeerde velden.");
        return;
      }
      toast.success("Concept opgeslagen");
      onOpenChange(false);
      if (thenSend) onSend(next.id);
    });
  }

  return (
    <FormPanel
      open={open}
      onOpenChange={onOpenChange}
      title={invoice ? `${noun} bewerken` : "Nieuwe factuur"}
      description={copy ? `Kopie van ${copy.label}, nog niet opgeslagen` : "Concept: het nummer volgt bij definitief maken"}
      submitLabel="Concept opslaan"
      extraSubmitLabel="Opslaan en versturen"
      pending={pending}
      error={result.ok ? undefined : result.message}
      onSubmit={save}
    >
      <FormSection title={noun}>
        <ComboboxField
          label="Klant"
          required
          wide
          disabled={isCredit}
          placeholder="Zoek een klant"
          options={options.customers.map((customer) => ({ value: customer.id, label: `${customer.name} (${customer.number})` }))}
          value={customerId}
          onValueChange={chooseCustomer}
          error={errors.customerId}
        />
        <TextField name="invoiceDate" label="Factuurdatum" type="date" required defaultValue={invoice?.invoiceDate ?? today} error={errors.invoiceDate} />
        <TextField name="paymentTermDays" label="Betaaltermijn in dagen" type="number" min={0} required value={paymentTermDays} onChange={(event) => setPaymentTermDays(event.target.value)} error={errors.paymentTermDays} />
        <TextField name="deliveryDate" label="Leverdatum" type="date" description="Invullen als die anders is dan de factuurdatum." defaultValue={invoice?.deliveryDate ?? ""} error={errors.deliveryDate} />
        <TextField name="reference" label="Referentie van de klant" description="Bijvoorbeeld een inkoopnummer." defaultValue={invoice?.reference} error={errors.reference} />
      </FormSection>
      {!isCredit && (
        <FormSection title="Aanbetaling">
          <TextField
            name="depositPercent"
            label="Vooraf te betalen in procenten"
            type="number"
            min={1}
            max={99}
            description="Bijvoorbeeld 50. Leeg betekent: geen aanbetaling."
            value={depositPercent}
            onChange={(event) => setDepositPercent(event.target.value)}
            error={errors.depositPercent}
          />
          {depositPercent && (
            <TextField
              name="depositTermDays"
              label="Aanbetaling binnen dagen"
              type="number"
              min={0}
              required
              description="De rest volgt binnen de gewone betaaltermijn."
              defaultValue={source?.depositTermDays ?? Math.min(7, Number(paymentTermDays) || 0)}
              error={errors.depositTermDays}
            />
          )}
        </FormSection>
      )}
      <FormSection title="Regels">
        <LinesField lines={lines} onChange={changeLines} products={options.products} units={options.units} defaultVatRate={defaults.vatRate} errors={errors} />
      </FormSection>
      <FormSection title="Tekst op de factuur">
        <TextareaField name="notes" label="Opmerking" description="Staat onder de totalen, voor de klant zichtbaar." defaultValue={source?.notes} error={errors.notes} />
      </FormSection>
    </FormPanel>
  );
}
