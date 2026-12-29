"use client";

import { FormSection, SelectField, TextField } from "@/components/template/form";
import { SettingsForm } from "@/components/template/settings-form";
import { vatRates } from "@/lib/vat";

import { saveVat } from "../actions";

type VatFormProps = {
  settings: { defaultVatRate: number; paymentTermDays: number; quoteValidDays: number };
  canEdit: boolean;
};

export function VatForm({ settings, canEdit }: VatFormProps) {
  return (
    <SettingsForm title="Btw en betaling" description="Standaardwaarden voor offertes en facturen" canEdit={canEdit} action={saveVat}>
      {(errors) => (
        <>
          <FormSection title="Btw">
            <SelectField name="defaultVatRate" label="Standaard btw-tarief" options={vatRates} defaultValue={String(settings.defaultVatRate)} error={errors.defaultVatRate} />
          </FormSection>
          <FormSection title="Termijnen">
            <TextField
              name="paymentTermDays"
              label="Betaaltermijn in dagen"
              type="number"
              min={0}
              description="Per klant aan te passen."
              defaultValue={settings.paymentTermDays}
              error={errors.paymentTermDays}
            />
            <TextField name="quoteValidDays" label="Offerte geldig in dagen" type="number" min={0} defaultValue={settings.quoteValidDays} error={errors.quoteValidDays} />
          </FormSection>
        </>
      )}
    </SettingsForm>
  );
}
