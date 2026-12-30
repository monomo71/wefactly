"use client";

import { FormSection, SelectField, TextField } from "@/components/template/form";
import { ImageField } from "@/components/template/image-field";
import { SettingsForm } from "@/components/template/settings-form";
import { countries } from "@/lib/countries";
import type { getSettings } from "@/lib/settings";

import { saveCompany } from "../actions";
import { LogoSizeField } from "./logo-size-field";

type CompanyFormProps = { settings: Awaited<ReturnType<typeof getSettings>>; canEdit: boolean };

export function CompanyForm({ settings, canEdit }: CompanyFormProps) {
  return (
    <SettingsForm title="Bedrijf" description="Gegevens op je offertes en facturen" canEdit={canEdit} action={saveCompany}>
      {(errors) => (
        <>
          <FormSection title="Bedrijfsgegevens">
            <TextField name="companyName" label="Bedrijfsnaam" required wide defaultValue={settings.companyName} error={errors.companyName} />
            <TextField name="cocNumber" label="KVK-nummer" defaultValue={settings.cocNumber} error={errors.cocNumber} />
            <TextField name="vatNumber" label="Btw-nummer" defaultValue={settings.vatNumber} error={errors.vatNumber} />
          </FormSection>
          <FormSection title="Logo">
            <ImageField
              key={settings.logoId}
              name="logo"
              label="Logo op je facturen"
              current={settings.logoId ? `/api/logo/${settings.logoId}` : undefined}
              error={errors.logo}
            />
            <LogoSizeField defaultValue={settings.logoSize} error={errors.logoSize} />
          </FormSection>
          <FormSection title="Contact">
            <TextField name="email" label="E-mailadres" type="email" defaultValue={settings.email} error={errors.email} />
            <TextField name="website" label="Website" defaultValue={settings.website} error={errors.website} />
            <TextField name="phone" label="Telefoonnummer" type="tel" defaultValue={settings.phone} error={errors.phone} />
            <TextField name="mobile" label="Mobiel nummer" type="tel" defaultValue={settings.mobile} error={errors.mobile} />
          </FormSection>
          <FormSection title="Adres">
            <TextField name="street" label="Straat en huisnummer" wide defaultValue={settings.street} error={errors.street} />
            <TextField name="zipCode" label="Postcode" defaultValue={settings.zipCode} error={errors.zipCode} />
            <TextField name="city" label="Plaats" defaultValue={settings.city} error={errors.city} />
            <SelectField name="country" label="Land" options={countries} defaultValue={settings.country} error={errors.country} />
          </FormSection>
          <FormSection title="Bankrekening">
            <TextField name="iban" label="IBAN" defaultValue={settings.iban} error={errors.iban} />
            <TextField name="accountHolder" label="Tenaamstelling" defaultValue={settings.accountHolder} error={errors.accountHolder} />
          </FormSection>
        </>
      )}
    </SettingsForm>
  );
}
