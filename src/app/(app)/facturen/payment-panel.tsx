"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { FormSection, SwitchField, TextField } from "@/components/template/form";
import { FormPanel } from "@/components/template/form-panel";
import type { FormResult } from "@/lib/form-result";
import { formatEuro } from "@/lib/price";

import { setInvoicePaid } from "./actions";
import type { Invoice } from "./invoice";

type PaymentPanelProps = { open: boolean; onOpenChange: (open: boolean) => void; invoice: Invoice | null; today: string; /** Opent de mail aan de klant. */ onMail: (id: string) => void };

export function PaymentPanel({ open, onOpenChange, invoice, today, onMail }: PaymentPanelProps) {
  const [result, setResult] = useState<FormResult>({ ok: true });
  const [pending, startTransition] = useTransition();

  function save(data: FormData) {
    if (!invoice) return;
    startTransition(async () => {
      const next = await setInvoicePaid(invoice.id, String(data.get("paidOn")));
      setResult(next);
      if (!next.ok) return;
      toast.success("Betaling vastgelegd");
      onOpenChange(false);
      if (data.has("confirm")) onMail(invoice.id);
    });
  }

  return (
    <FormPanel
      open={open}
      onOpenChange={onOpenChange}
      title="Betaling vastleggen"
      description={invoice ? `${invoice.number}, ${formatEuro(invoice.totalIncl)}` : ""}
      pending={pending}
      error={result.ok ? undefined : result.message}
      onSubmit={save}
    >
      <FormSection title="Betaling">
        <TextField name="paidOn" label="Betaald op" type="date" required max={today} defaultValue={today} error={result.ok ? undefined : result.errors?.paidOn} />
        <SwitchField name="confirm" label="Klant bedanken per e-mail" description="Na het opslaan zie je de mail en kun je die nog aanpassen." />
      </FormSection>
    </FormPanel>
  );
}
