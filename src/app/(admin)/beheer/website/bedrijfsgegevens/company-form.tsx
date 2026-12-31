"use client";

import { FormSection, SelectField, TextField } from "@/components/template/form";
import { Notice } from "@/components/template/notice";
import { SettingsForm } from "@/components/template/settings-form";

import { saveCompanyChoice } from "./actions";

type CompanyFormProps = { companyId: string; legalName: string; /** Wat er bij het gekozen bedrijf nog niet is ingevuld. */ missing: string[]; companies: { value: string; label: string }[] };

export function CompanyForm({ companyId, legalName, missing, companies }: CompanyFormProps) {
  const name = companies.find((item) => item.value === companyId)?.label ?? "je bedrijf";
  return (
    <SettingsForm title="Bedrijfsgegevens" description="Wie er achter de website zit" canEdit action={saveCompanyChoice}>
      {(errors) => (
        <>
          <div className="mb-12">
            {missing.length > 0 ? (
              <Notice title="Er ontbreken nog gegevens">{`Op de website ontbreekt nog: ${missing.join(", ")}. Open ${name} en vul dit aan bij Instellingen > Bedrijf.`}</Notice>
            ) : (
              <Notice tone="neutral" title="Je wijzigt je gegevens op één plek">{"Adres, telefoon, e-mail, KVK, btw en IBAN komen uit Instellingen > Bedrijf van het bedrijf dat je hier kiest. Op je facturen staan dus dezelfde."}</Notice>
            )}
          </div>
          <FormSection title="Bedrijf">
            <SelectField name="companyId" label="Bedrijf achter de website" required options={companies} defaultValue={companies.some((item) => item.value === companyId) ? companyId : undefined} error={errors.companyId} />
            <TextField name="legalName" label="Naam bij de KVK" defaultValue={legalName} description="Alleen als die anders is. Op de website staat dan bijvoorbeeld: weFactly - by Studio Voorbeeld." error={errors.legalName} />
          </FormSection>
        </>
      )}
    </SettingsForm>
  );
}
