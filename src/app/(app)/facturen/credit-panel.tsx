"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { ComboboxField } from "@/components/template/combobox-field";
import { FormSection } from "@/components/template/form";
import { FormPanel } from "@/components/template/form-panel";
import { formatEuro } from "@/lib/price";

import { createCreditInvoice } from "./actions";
import type { Invoice } from "./invoice";

type CreditPanelProps = { open: boolean; onOpenChange: (open: boolean) => void; /** Facturen die nog te crediteren zijn. */ invoices: Invoice[] };

export function CreditPanel({ open, onOpenChange, invoices }: CreditPanelProps) {
  const [invoiceId, setInvoiceId] = useState("");
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  function save() {
    if (!invoiceId) return setError("Kies een factuur.");
    startTransition(async () => {
      const result = await createCreditInvoice(invoiceId);
      if (!result.ok) return setError(result.message);
      toast.success("Concept-creditnota staat klaar", { description: "Pas de regels aan als je maar een deel wilt crediteren." });
      onOpenChange(false);
    });
  }

  return (
    <FormPanel open={open} onOpenChange={onOpenChange} title="Creditnota maken" description="Ook wel creditfactuur" submitLabel="Concept maken" pending={pending} onSubmit={save}>
      <FormSection title="Factuur">
        <ComboboxField
          label="Welke factuur crediteer je?"
          required
          wide
          placeholder="Zoek op nummer of klant"
          options={invoices.map((invoice) => ({ value: invoice.id, label: `${invoice.number} ${invoice.customerName}, ${formatEuro(invoice.totalIncl)}` }))}
          value={invoiceId}
          onValueChange={(id) => {
            setInvoiceId(id);
            setError(undefined);
          }}
          error={error}
        />
        <p className="text-sm text-muted-foreground sm:col-span-2">
          {invoices.length === 0
            ? "Er zijn nog geen definitieve facturen om te crediteren. Een concept kun je gewoon aanpassen of verwijderen."
            : "Er komt een concept klaar te staan met dezelfde regels en negatieve aantallen. Je kunt dat nog aanpassen."}
        </p>
      </FormSection>
    </FormPanel>
  );
}
