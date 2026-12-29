import type { Metadata } from "next";

import { FormSection, TextField } from "@/components/template/form";
import { Page } from "@/components/template/page";

import { SaveButton } from "../save-button";

export const metadata: Metadata = { title: "Nummering" };

export default function NumberingSettingsPage() {
  return (
    <Page title="Nummering" description="Nummerreeksen per onderdeel" actions={<SaveButton />}>
      <div className="max-w-4xl">
        <FormSection title="Voorvoegsels">
          <TextField name="customerPrefix" label="Klanten" defaultValue="KLT-" />
          <TextField name="productPrefix" label="Producten" defaultValue="PRD-" />
          <TextField name="quotePrefix" label="Offertes" defaultValue="OFF-" />
          <TextField name="invoicePrefix" label="Facturen" defaultValue="FAC-" />
        </FormSection>
      </div>
    </Page>
  );
}
