import type { Metadata } from "next";

import { FormSection, TextField } from "@/components/template/form";
import { Page } from "@/components/template/page";

import { SaveButton } from "../save-button";

export const metadata: Metadata = { title: "Bedrijf" };

export default function CompanySettingsPage() {
  return (
    <Page title="Bedrijf" description="Gegevens op je offertes en facturen" actions={<SaveButton />}>
      <div className="max-w-4xl">
        <FormSection title="Bedrijfsgegevens">
          <TextField name="companyName" label="Bedrijfsnaam" wide />
          <TextField name="cocNumber" label="KVK-nummer" />
          <TextField name="vatNumber" label="Btw-nummer" />
        </FormSection>
        <FormSection title="Adres">
          <TextField name="street" label="Straat en huisnummer" wide />
          <TextField name="zipCode" label="Postcode" />
          <TextField name="city" label="Plaats" />
        </FormSection>
        <FormSection title="Bankrekening">
          <TextField name="iban" label="IBAN" />
          <TextField name="accountHolder" label="Tenaamstelling" />
        </FormSection>
      </div>
    </Page>
  );
}
