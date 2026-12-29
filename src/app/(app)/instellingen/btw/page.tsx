import type { Metadata } from "next";

import { FormSection, SelectField, TextField } from "@/components/template/form";
import { Page } from "@/components/template/page";

import { SaveButton } from "../save-button";

export const metadata: Metadata = { title: "Btw en betaling" };

const vatRates = [
  { value: "21", label: "21%" },
  { value: "9", label: "9%" },
  { value: "0", label: "0%" },
];

export default function VatSettingsPage() {
  return (
    <Page title="Btw en betaling" description="Standaardwaarden voor facturen" actions={<SaveButton />}>
      <div className="max-w-4xl">
        <FormSection title="Standaardwaarden">
          <SelectField name="vatRate" label="Btw-tarief" defaultValue="21" options={vatRates} />
          <TextField name="paymentTerm" label="Betaaltermijn in dagen" type="number" min={0} defaultValue={14} />
        </FormSection>
      </div>
    </Page>
  );
}
