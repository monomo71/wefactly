"use client";

import { FormSection, SelectField, SwitchField, TextField } from "@/components/template/form";
import { SettingsForm } from "@/components/template/settings-form";
import type { ReminderSettings } from "@/lib/reminders";

import { saveReminders } from "../actions";

type RemindersFormProps = { settings: ReminderSettings; /** Gemailde facturen die nu al te laat zijn. */ overdueCount: number; canEdit: boolean };

const hours = Array.from({ length: 24 }, (_, hour) => ({ value: String(hour), label: `${String(hour).padStart(2, "0")}:00 uur` }));
const money = (amount: number) => (amount === 0 ? "" : amount.toFixed(2).replace(".", ","));

export function RemindersForm({ settings, overdueCount, canEdit }: RemindersFormProps) {
  const alreadyLate = overdueCount === 0 ? "" : overdueCount === 1 ? " Er is nu 1 factuur te laat, die gaat dan ook mee." : ` Er zijn nu ${overdueCount} facturen te laat, die gaan dan ook mee.`;
  return (
    <SettingsForm title="Herinneringen" description="Wanneer herinneringen en aanmaningen gaan" canEdit={canEdit} action={saveReminders}>
      {(errors) => (
        <>
          <FormSection title="Facturen">
            <SwitchField
              name="automatic"
              label="Automatisch versturen"
              description={`Alleen voor facturen die je met weFactly hebt gemaild. Elke factuur begint bij de eerste stap. Ter incasso gaat nooit automatisch.${alreadyLate}`}
              defaultChecked={settings.automatic}
            />
            <TextField name="reminder1Days" label="1e herinnering na dagen" type="number" min={1} description="Dagen na de uiterste betaaldatum. Leeg is overslaan." defaultValue={settings.reminder1Days ?? ""} error={errors.reminder1Days} />
            <TextField name="reminder2Days" label="2e herinnering na dagen" type="number" min={1} defaultValue={settings.reminder2Days ?? ""} error={errors.reminder2Days} />
            <TextField name="notice1Days" label="1e aanmaning na dagen" type="number" min={1} defaultValue={settings.notice1Days ?? ""} error={errors.notice1Days} />
            <TextField name="notice2Days" label="Laatste aanmaning na dagen" type="number" min={1} description="De klant krijgt dan nog 14 dagen. Daarna adviseert weFactly incasso." defaultValue={settings.notice2Days ?? ""} error={errors.notice2Days} />
          </FormSection>
          <FormSection title="Kosten voor zakelijke klanten">
            <p className="text-sm text-muted-foreground sm:col-span-2">
              Reken alleen kosten als dat in je voorwaarden staat. Een particulier krijgt deze kosten nooit, dat mag wettelijk niet.
            </p>
            <TextField name="reminder2Costs" label="Bij de 2e herinnering in euro" inputMode="decimal" placeholder="0,00" defaultValue={money(settings.reminder2Costs)} error={errors.reminder2Costs} />
            <TextField name="notice1Costs" label="Bij de 1e aanmaning in euro" inputMode="decimal" placeholder="0,00" defaultValue={money(settings.notice1Costs)} error={errors.notice1Costs} />
            <TextField name="notice2Costs" label="Bij de laatste aanmaning in euro" inputMode="decimal" placeholder="0,00" defaultValue={money(settings.notice2Costs)} error={errors.notice2Costs} />
          </FormSection>
          <FormSection title="Offertes">
            <SwitchField name="quotesAutomatic" label="Automatisch herinneren aan een offerte" description="Eén keer, als er nog geen antwoord is." defaultChecked={settings.quotesAutomatic} />
            <TextField name="quoteDaysBefore" label="Dagen voor het verlopen" type="number" min={0} defaultValue={settings.quoteDaysBefore} error={errors.quoteDaysBefore} />
          </FormSection>
          <FormSection title="Tijdstip">
            <SelectField name="sendHour" label="Versturen vanaf" options={hours} defaultValue={String(settings.sendHour)} description="Nederlandse tijd. weFactly moet dan wel aanstaan." error={errors.sendHour} />
          </FormSection>
        </>
      )}
    </SettingsForm>
  );
}
