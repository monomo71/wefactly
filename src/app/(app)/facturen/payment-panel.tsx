"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { FormSection, SelectField, SwitchField, TextField } from "@/components/template/form";
import { FormPanel } from "@/components/template/form-panel";
import { DetailList } from "@/components/template/view-panel";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/dates";
import { type FormResult, withoutErrors } from "@/lib/form-result";
import { openAmount, openDeposit, roundEuros } from "@/lib/invoice";
import { formatEuro, parsePrice } from "@/lib/price";

import { addPayment } from "./actions";
import { type Invoice, paymentLabels, paymentMethods } from "./invoice";

type PaymentPanelProps = { open: boolean; onOpenChange: (open: boolean) => void; invoice: Invoice | null; today: string; /** Opent de mail aan de klant. */ onMail: (id: string) => void };

const toInput = (amount: number) => amount.toFixed(2).replace(".", ",");
const methods = Object.entries(paymentMethods).map(([value, label]) => ({ value, label }));

/** Een hele betaling, een deel of een aanbetaling. Bij een creditfactuur: wat je hebt terugbetaald. */
export function PaymentPanel({ open, onOpenChange, invoice, today, onMail }: PaymentPanelProps) {
  const remaining = invoice ? Math.abs(openAmount(invoice)) : 0;
  const deposit = invoice ? Math.min(openDeposit(invoice), remaining) : 0;
  const costs = invoice?.openCosts ?? 0;
  const isRefund = Boolean(invoice?.creditsInvoiceId);
  // Een aanbetaling die nog niet binnen is, is de betaling die je nu verwacht.
  const [amount, setAmount] = useState(toInput(deposit || remaining));
  const [result, setResult] = useState<FormResult>({ ok: true });
  const [pending, startTransition] = useTransition();
  const errors = result.ok ? {} : (result.errors ?? {});

  const choices = [
    ...(deposit > 0 && deposit < remaining ? [{ label: `Aanbetaling ${formatEuro(deposit)}`, amount: deposit }] : []),
    { label: `${invoice?.paidTotal ? "Rest" : "Alles"} ${formatEuro(remaining)}`, amount: remaining },
    ...(costs > 0 ? [{ label: `Met kosten ${formatEuro(roundEuros(remaining + costs))}`, amount: roundEuros(remaining + costs) }] : []),
  ];
  const entered = parsePrice(amount, 2);
  const left = entered === null ? null : roundEuros(remaining - entered / 10_000);

  function change(next: string) {
    setAmount(next);
    setResult((current) => withoutErrors(current, "amount"));
  }

  function save(data: FormData) {
    if (!invoice || pending) return;
    startTransition(async () => {
      const next = await addPayment(invoice.id, Object.fromEntries(data));
      setResult(next.ok ? { ok: true } : next);
      if (!next.ok) return;
      toast.success(isRefund ? "Terugbetaling vastgelegd" : next.isSettled ? "Factuur is helemaal betaald" : "Deelbetaling vastgelegd");
      onOpenChange(false);
      if (data.has("confirm")) onMail(invoice.id);
    });
  }

  return (
    <FormPanel
      open={open}
      onOpenChange={onOpenChange}
      title={isRefund ? "Terugbetaling vastleggen" : "Betaling vastleggen"}
      description={invoice ? `${invoice.number}, ${invoice.customerName}` : ""}
      pending={pending}
      error={result.ok ? undefined : result.message}
      onSubmit={save}
    >
      {invoice && (
        <FormSection title="Stand">
          <div className="sm:col-span-2">
            <DetailList
              items={[
                { label: "Totaal", value: formatEuro(Math.abs(invoice.totalIncl)) },
                { label: isRefund ? "Terugbetaald of verrekend" : "Betaald of verrekend", value: formatEuro(Math.abs(invoice.paidTotal)) },
                { label: "Nog open", value: formatEuro(remaining) },
                ...(costs > 0 ? [{ label: "Aanmaningskosten", value: formatEuro(costs) }] : []),
                ...(deposit > 0 && invoice.depositDueDate ? [{ label: `Aanbetaling (${invoice.depositPercent}%)`, value: `${formatEuro(deposit)}, uiterlijk ${formatDate(invoice.depositDueDate)}` }] : []),
              ]}
            />
          </div>
        </FormSection>
      )}
      <FormSection title={isRefund ? "Terugbetaling" : "Betaling"}>
        <TextField
          name="amount"
          label="Bedrag in euro"
          required
          inputMode="decimal"
          value={amount}
          onChange={(event) => change(event.target.value)}
          description={left === null || left < 0 ? undefined : left === 0 ? "Hiermee is alles voldaan." : `Daarna staat er nog ${formatEuro(left)} open.`}
          error={errors.amount}
        />
        {choices.length > 1 && (
          <div role="group" aria-label="Snel kiezen" className="flex flex-wrap items-center gap-2">
            {choices.map((choice) => (
              <Button key={choice.label} type="button" variant="outline" size="sm" onClick={() => change(toInput(choice.amount))}>{choice.label}</Button>
            ))}
          </div>
        )}
        <TextField name="paidOn" label="Betaald op" type="date" required max={today} defaultValue={today} error={errors.paidOn} />
        <SelectField name="method" label="Betaalwijze" options={methods} defaultValue="bank" error={errors.method} />
        {!isRefund && <SwitchField name="confirm" label="Klant bedanken per e-mail" description="Na het opslaan zie je de mail en kun je die nog aanpassen." />}
      </FormSection>
      {invoice && invoice.payments.length > 0 && (
        <FormSection title="Eerdere betalingen">
          <ul className="flex flex-col gap-2 text-sm sm:col-span-2">
            {invoice.payments.map((payment) => (
              <li key={payment.id} className="flex justify-between gap-4">
                <span>{[formatDate(payment.paidOn), paymentLabels[payment.method], payment.createdByName].filter(Boolean).join(", ")}</span>
                <span className="tabular-nums">{formatEuro(Math.abs(payment.amount) + payment.costs)}</span>
              </li>
            ))}
          </ul>
        </FormSection>
      )}
    </FormPanel>
  );
}
