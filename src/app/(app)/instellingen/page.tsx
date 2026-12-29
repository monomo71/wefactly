import type { Metadata } from "next";

import { FormSection, SelectField, TextField } from "@/components/template/form";
import { Page } from "@/components/template/page";
import { SettingsTabs } from "@/components/template/settings-tabs";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Instellingen" };

/** Opmaakvoorbeeld: opslaan volgt met de database in stap 3. */
export default function SettingsPage() {
  return (
    <Page
      title="Instellingen"
      description="Bedrijf, nummering en btw"
      actions={<Button size="sm" disabled>Opslaan volgt in stap 3</Button>}
    >
      <SettingsTabs
        tabs={[
          {
            value: "bedrijf",
            label: "Bedrijf",
            content: (
              <>
                <FormSection title="Bedrijfsgegevens">
                  <TextField name="companyName" label="Bedrijfsnaam" wide />
                  <TextField name="cocNumber" label="KVK-nummer" />
                  <TextField name="vatNumber" label="Btw-nummer" />
                </FormSection>
                <FormSection title="Betaling">
                  <TextField name="iban" label="IBAN" />
                  <TextField name="accountHolder" label="Tenaamstelling" />
                </FormSection>
              </>
            ),
          },
          {
            value: "nummering",
            label: "Nummering",
            content: (
              <FormSection title="Nummerreeksen">
                <TextField name="customerPrefix" label="Voorvoegsel klanten" defaultValue="KLT-" />
                <TextField name="productPrefix" label="Voorvoegsel producten" defaultValue="PRD-" />
                <TextField name="quotePrefix" label="Voorvoegsel offertes" defaultValue="OFF-" />
                <TextField name="invoicePrefix" label="Voorvoegsel facturen" defaultValue="FAC-" />
              </FormSection>
            ),
          },
          {
            value: "btw",
            label: "Btw",
            content: (
              <FormSection title="Standaardwaarden">
                <SelectField
                  name="vatRate"
                  label="Standaard btw-tarief"
                  defaultValue="21"
                  options={[
                    { value: "21", label: "21%" },
                    { value: "9", label: "9%" },
                    { value: "0", label: "0%" },
                  ]}
                />
                <TextField name="paymentTerm" label="Betaaltermijn in dagen" type="number" min={0} defaultValue={14} />
              </FormSection>
            ),
          },
        ]}
      />
    </Page>
  );
}
