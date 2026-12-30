"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { FormSection, SelectField, TextField } from "@/components/template/form";
import { FormPanel } from "@/components/template/form-panel";
import { DetailList } from "@/components/template/view-panel";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/dates";
import { getDue } from "@/lib/invoice";
import { formatEuro, parsePrice } from "@/lib/price";
import { adviceLabels, getAdvice, getNextStep, maxCosts, reminderLabels, type ReminderSettings, type ReminderStep, reminderSteps, suggestCosts } from "@/lib/reminders";

import { recordReminder, removeReminder } from "./actions";
import type { Invoice } from "./invoice";

type ReminderPanelProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  invoice: Invoice | null;
  settings: ReminderSettings;
  today: string;
  onMail: (id: string, step: ReminderStep, costs: number) => void;
};

const toInput = (amount: number) => (amount === 0 ? "" : amount.toFixed(2).replace(".", ","));

/** Zelf een herinnering of aanmaning sturen, of een factuur ter incasso geven. */
export function ReminderPanel({ open, onOpenChange, invoice, settings, today, onMail }: ReminderPanelProps) {
  const due = invoice && getDue(invoice, today);
  const history = invoice?.reminders ?? [];
  const kind = invoice?.customerKind ?? "consumer";
  const costsFor = (next: ReminderStep) => (due ? toInput(suggestCosts(kind, next, due, history, settings, today)) : "");

  const [step, setStep] = useState<ReminderStep>(() => (due && getNextStep(due, history, settings)?.step) || "reminder1");
  const [costs, setCosts] = useState(() => costsFor(step));
  const [error, setError] = useState<string>();
  const [costsError, setCostsError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const canCharge = due ? maxCosts(kind, step, due, history, today) !== 0 : false;

  function chooseStep(next: ReminderStep) {
    setStep(next);
    setCosts(costsFor(next));
    setError(undefined);
    setCostsError(undefined);
  }

  function submit(_: FormData, isRecordOnly: boolean) {
    if (!invoice || pending) return;
    const amount = !canCharge || costs.trim() === "" ? 0 : parsePrice(costs, 2);
    if (amount === null) return setCostsError("Vul een bedrag in, bijvoorbeeld 40,00.");
    const euros = amount / 10_000;
    if (!isRecordOnly) {
      onOpenChange(false);
      onMail(invoice.id, step, euros);
      return;
    }
    startTransition(async () => {
      const result = await recordReminder(invoice.id, step, euros);
      if (!result.ok) return setError(result.message);
      toast.success(`${reminderLabels[step]} vastgelegd`);
      onOpenChange(false);
    });
  }

  function remove(id: string) {
    if (!invoice || pending) return;
    startTransition(async () => {
      const result = await removeReminder(invoice.id, id);
      if (result.ok) toast.success("Regel verwijderd");
      else setError(result.message);
    });
  }

  return (
    <FormPanel
      open={open}
      onOpenChange={onOpenChange}
      title="Herinnering of aanmaning"
      description={invoice ? `${invoice.number}, ${invoice.customerName}` : ""}
      submitLabel="Mail bekijken"
      extraSubmitLabel="Alleen vastleggen"
      extraIsSecondary
      pending={pending}
      error={error}
      onSubmit={submit}
    >
      {invoice && due && (
        <FormSection title="Stand">
          <div className="sm:col-span-2">
            <DetailList
              items={[
                { label: due.term === "deposit" ? "Aanbetaling te laat" : "Te laat", value: formatEuro(due.amount) },
                { label: "Uiterste betaaldatum", value: formatDate(due.dueDate) },
                { label: "Soort klant", value: kind === "business" ? "Zakelijk" : "Particulier" },
                { label: "Advies", value: adviceLabels[getAdvice(due, history, settings, today)] },
                ...(invoice.openCosts > 0 ? [{ label: "Eerder berekende kosten", value: formatEuro(invoice.openCosts) }] : []),
              ]}
            />
          </div>
        </FormSection>
      )}
      <FormSection title="Versturen">
        <SelectField
          name="step"
          label="Wat stuur je?"
          required
          options={reminderSteps.map((value) => ({ value, label: reminderLabels[value] }))}
          value={step}
          onValueChange={(next) => chooseStep(next as ReminderStep)}
        />
        {canCharge ? (
          <TextField
            name="costs"
            label="Kosten in euro"
            inputMode="decimal"
            placeholder="0,00"
            value={costs}
            onChange={(event) => {
              setCosts(event.target.value);
              setError(undefined);
              setCostsError(undefined);
            }}
            description={step === "collection" ? "Voorstel volgens de wettelijke staffel, zonder btw. Leeg is geen kosten." : "Alleen als dit in je voorwaarden staat. Leeg is geen kosten."}
            error={costsError}
          />
        ) : (
          <p className="self-end text-sm text-muted-foreground">
            {step === "collection"
              ? "Bij een particulier mogen incassokosten pas 14 dagen nadat de laatste aanmaning per mail is verstuurd."
              : "Een particulier betaalt geen herinnerings- of aanmaningskosten."}
          </p>
        )}
        <p className="text-sm text-muted-foreground sm:col-span-2">
          {step === "collection" ? "De factuur krijgt de status Ter incasso. De overdracht aan een incassobureau regel je zelf. " : ""}
          Kies Alleen vastleggen als je dit per post of telefoon hebt gedaan.
        </p>
      </FormSection>
      {history.length > 0 && (
        <FormSection title="Al gedaan">
          <ul className="flex flex-col gap-3 text-sm sm:col-span-2">
            {history.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-4">
                <span>
                  {formatDate(item.sentOn)}: {reminderLabels[item.step]}
                  {item.term === "deposit" ? " voor de aanbetaling" : ""}
                  {item.isAutomatic ? ", automatisch gemaild" : `, ${item.channel === "mail" ? "gemaild" : "zonder mail"}${item.createdByName && ` door ${item.createdByName}`}`}
                  {item.costs > 0 && `, ${formatEuro(item.costs)} kosten`}
                </span>
                {(item.channel === "other" || item.step === "collection") && (
                  <Button type="button" variant="ghost" size="sm" disabled={pending} aria-label={`${reminderLabels[item.step]} van ${formatDate(item.sentOn)} verwijderen`} onClick={() => remove(item.id)}>
                    Verwijderen
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </FormSection>
      )}
    </FormPanel>
  );
}
