"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { FormSection, SelectField, SwitchField, TextareaField, TextField } from "@/components/template/form";
import { FormPanel } from "@/components/template/form-panel";
import { FormTabs } from "@/components/template/form-tabs";
import { countries } from "@/lib/countries";
import type { FormResult } from "@/lib/form-result";

import { saveCustomer } from "./actions";
import { ContactsField, type EditableContact } from "./contacts-field";
import { type Customer, type CustomerGroup, customerKinds } from "./customer";

/** Tab waarop een veld staat. Velden die hier ontbreken staan op Algemeen. */
const tabByField: Record<string, string> = {
  contacts: "contacten",
  cocNumber: "financieel",
  vatNumber: "financieel",
  iban: "financieel",
  invoiceEmail: "financieel",
  paymentTermDays: "financieel",
  autoReminders: "financieel",
  notes: "notities",
};
const tabOf = (field: string) => tabByField[field.split(".")[0]] ?? "algemeen";

type CustomerPanelProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customer: Customer | null;
  groups: CustomerGroup[];
  defaultPaymentTermDays: number;
};

export function CustomerPanel({ open, onOpenChange, customer, groups, defaultPaymentTermDays }: CustomerPanelProps) {
  const [tab, setTab] = useState("algemeen");
  const [contacts, setContacts] = useState<EditableContact[]>(() =>
    (customer?.contacts ?? []).map((contact) => ({ ...contact, key: contact.id ?? contact.name })),
  );
  const [result, setResult] = useState<FormResult>({ ok: true });
  const [pending, startTransition] = useTransition();
  const errors = result.ok ? {} : (result.errors ?? {});
  const tabsWithErrors = new Set(Object.keys(errors).map(tabOf));

  function save(data: FormData) {
    startTransition(async () => {
      const next = await saveCustomer(customer?.id ?? null, {
        ...Object.fromEntries(data),
        contacts: contacts.map(({ id, name, jobTitle, email, phone, mobile, notes, isPrimary }) => ({ id, name, jobTitle, email, phone, mobile, notes, isPrimary })),
      });
      setResult(next);
      if (next.ok) {
        toast.success(customer ? "Klant bijgewerkt" : "Klant toegevoegd");
        onOpenChange(false);
        return;
      }
      const invalidTabs = Object.keys(next.errors ?? {}).map(tabOf);
      if (invalidTabs.length > 0 && !invalidTabs.includes(tab)) setTab(invalidTabs[0]);
    });
  }

  return (
    <FormPanel
      open={open}
      onOpenChange={onOpenChange}
      title={customer ? customer.name : "Nieuwe klant"}
      description={customer ? customer.number : "Het klantnummer volgt bij het opslaan"}
      pending={pending}
      error={result.ok ? undefined : result.message}
      onSubmit={save}
    >
      <FormTabs
        value={tab}
        onValueChange={setTab}
        tabs={[
          {
            value: "algemeen",
            label: "Algemeen",
            hasError: tabsWithErrors.has("algemeen"),
            content: (
              <>
                <FormSection title="Klant">
                  <TextField name="name" label="Bedrijfsnaam" required description="Particulier? Vul dan de naam van de persoon in." defaultValue={customer?.name} error={errors.name} />
                  <SelectField
                    name="kind"
                    label="Soort klant"
                    description="Een particulier krijgt nooit herinnerings- of aanmaningskosten."
                    options={customerKinds}
                    defaultValue={customer?.kind ?? "consumer"}
                    error={errors.kind}
                  />
                  <SelectField
                    name="groupId"
                    label="Klantgroep"
                    options={[{ value: "", label: "Geen groep" }, ...groups.map((group) => ({ value: group.id, label: group.name }))]}
                    defaultValue={customer?.groupId ?? ""}
                    error={errors.groupId}
                  />
                  <TextField name="email" label="E-mailadres" type="email" defaultValue={customer?.email} error={errors.email} />
                  <TextField name="website" label="Website" defaultValue={customer?.website} error={errors.website} />
                  <TextField name="phone" label="Telefoonnummer" type="tel" defaultValue={customer?.phone} error={errors.phone} />
                  <TextField name="mobile" label="Mobiel nummer" type="tel" defaultValue={customer?.mobile} error={errors.mobile} />
                </FormSection>
                <FormSection title="Adres">
                  <TextField name="street" label="Straat en huisnummer" wide defaultValue={customer?.street} error={errors.street} />
                  <TextField name="zipCode" label="Postcode" defaultValue={customer?.zipCode} error={errors.zipCode} />
                  <TextField name="city" label="Plaats" defaultValue={customer?.city} error={errors.city} />
                  <SelectField name="country" label="Land" options={countries} defaultValue={customer?.country ?? "NL"} error={errors.country} />
                </FormSection>
              </>
            ),
          },
          {
            value: "contacten",
            label: "Contactpersonen",
            hasError: tabsWithErrors.has("contacten"),
            content: <ContactsField contacts={contacts} onChange={setContacts} errors={errors} />,
          },
          {
            value: "financieel",
            label: "Financieel",
            hasError: tabsWithErrors.has("financieel"),
            content: (
              <>
                <FormSection title="Bedrijf">
                  <TextField name="cocNumber" label="KVK-nummer" defaultValue={customer?.cocNumber} error={errors.cocNumber} />
                  <TextField name="vatNumber" label="Btw-nummer" defaultValue={customer?.vatNumber} error={errors.vatNumber} />
                </FormSection>
                <FormSection title="Betaling">
                  <TextField
                    name="invoiceEmail"
                    label="E-mailadres voor facturen"
                    type="email"
                    wide
                    description="Bijvoorbeeld van de boekhouding. Leeg betekent dat facturen naar het gewone e-mailadres gaan."
                    defaultValue={customer?.invoiceEmail}
                    error={errors.invoiceEmail}
                  />
                  <TextField name="iban" label="IBAN" defaultValue={customer?.iban} error={errors.iban} />
                  <TextField
                    name="paymentTermDays"
                    label="Betaaltermijn in dagen"
                    type="number"
                    min={0}
                    description={`Leeg is de standaard: ${defaultPaymentTermDays} dagen.`}
                    defaultValue={customer?.paymentTermDays ?? ""}
                    error={errors.paymentTermDays}
                  />
                  <SwitchField
                    name="autoReminders"
                    label="Automatische herinneringen"
                    description="Werkt alleen als ze ook bij Instellingen > Herinneringen aanstaan. Zelf versturen kan altijd."
                    defaultChecked={customer?.autoReminders ?? true}
                  />
                </FormSection>
              </>
            ),
          },
          {
            value: "notities",
            label: "Notities",
            hasError: tabsWithErrors.has("notities"),
            content: (
              <FormSection title="Interne notities">
                <TextareaField name="notes" label="Notities" description="Komt nooit op een offerte of factuur." defaultValue={customer?.notes} error={errors.notes} />
              </FormSection>
            ),
          },
        ]}
      />
    </FormPanel>
  );
}
