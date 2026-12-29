"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { ComboboxField } from "@/components/template/combobox-field";
import { FormSection, TextareaField, TextField } from "@/components/template/form";
import { FormPanel } from "@/components/template/form-panel";
import type { FormResult } from "@/lib/form-result";

import { saveInvoice } from "./actions";
import type { CustomerOption, Invoice, ProductOption } from "./invoice";
import { type EditableLine, LinesField } from "./lines-field";

type InvoicePanelProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  invoice: Invoice | null;
  customers: CustomerOption[];
  products: ProductOption[];
  units: string[];
  defaults: { vatRate: number; paymentTermDays: number };
  today: string;
};

export function InvoicePanel({ open, onOpenChange, invoice, customers, products, units, defaults, today }: InvoicePanelProps) {
  const [customerId, setCustomerId] = useState(invoice?.customerId ?? "");
  const [paymentTermDays, setPaymentTermDays] = useState(String(invoice?.paymentTermDays ?? defaults.paymentTermDays));
  const [lines, setLines] = useState<EditableLine[]>(() => (invoice?.lines ?? []).map((line, index) => ({ ...line, key: String(index) })));
  const [result, setResult] = useState<FormResult>({ ok: true });
  const [pending, startTransition] = useTransition();
  const errors = result.ok ? {} : (result.errors ?? {});
  const isCredit = Boolean(invoice?.creditsInvoiceId);
  const noun = isCredit ? "Creditfactuur" : "Factuur";

  function clearErrors(start: string) {
    setResult((current) =>
      current.ok ? current : { ...current, errors: Object.fromEntries(Object.entries(current.errors ?? {}).filter(([field]) => !field.startsWith(start))) },
    );
  }

  function changeLines(next: EditableLine[], changed: string) {
    setLines(next);
    clearErrors(changed);
  }

  function chooseCustomer(id: string) {
    setCustomerId(id);
    clearErrors("customerId");
    const customer = customers.find((item) => item.id === id);
    if (customer) setPaymentTermDays(String(customer.paymentTermDays ?? defaults.paymentTermDays));
  }

  function save(data: FormData) {
    startTransition(async () => {
      const text = (name: string) => String(data.get(name) ?? "");
      const next = await saveInvoice(invoice?.id ?? null, {
        customerId,
        invoiceDate: text("invoiceDate"),
        deliveryDate: text("deliveryDate"),
        paymentTermDays,
        reference: text("reference"),
        notes: text("notes"),
        lines: lines.map(({ productId, description, quantity, unit, price, priceBasis, vatRate }) => ({ productId, description, quantity, unit, price, priceBasis, vatRate })),
      });
      setResult(next);
      if (!next.ok) {
        if (next.errors) toast.error("Controleer de gemarkeerde velden.");
        return;
      }
      toast.success("Concept opgeslagen");
      onOpenChange(false);
    });
  }

  return (
    <FormPanel
      open={open}
      onOpenChange={onOpenChange}
      title={invoice ? `${noun} bewerken` : "Nieuwe factuur"}
      description="Concept: het nummer volgt bij definitief maken"
      submitLabel="Concept opslaan"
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
          options={customers.map((customer) => ({ value: customer.id, label: `${customer.name} (${customer.number})` }))}
          value={customerId}
          onValueChange={chooseCustomer}
          error={errors.customerId}
        />
        <TextField name="invoiceDate" label="Factuurdatum" type="date" required defaultValue={invoice?.invoiceDate ?? today} error={errors.invoiceDate} />
        <TextField name="paymentTermDays" label="Betaaltermijn in dagen" type="number" min={0} required value={paymentTermDays} onChange={(event) => setPaymentTermDays(event.target.value)} error={errors.paymentTermDays} />
        <TextField name="deliveryDate" label="Leverdatum" type="date" description="Invullen als die anders is dan de factuurdatum." defaultValue={invoice?.deliveryDate ?? ""} error={errors.deliveryDate} />
        <TextField name="reference" label="Referentie van de klant" description="Bijvoorbeeld een inkoopnummer." defaultValue={invoice?.reference} error={errors.reference} />
      </FormSection>
      <FormSection title="Regels">
        <LinesField lines={lines} onChange={changeLines} products={products} units={units} defaultVatRate={defaults.vatRate} errors={errors} />
      </FormSection>
      <FormSection title="Tekst op de factuur">
        <TextareaField name="notes" label="Opmerking" description="Staat onder de totalen, voor de klant zichtbaar." defaultValue={invoice?.notes} error={errors.notes} />
      </FormSection>
    </FormPanel>
  );
}
