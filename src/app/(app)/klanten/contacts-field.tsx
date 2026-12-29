"use client";

import { PlusIcon, StarIcon, Trash2Icon } from "lucide-react";

import { TextareaField, TextField } from "@/components/template/form";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import type { FieldErrors } from "@/lib/form-result";

import type { CustomerContact } from "./customer";

export type EditableContact = CustomerContact & { key: string };

type ContactsFieldProps = {
  contacts: EditableContact[];
  onChange: (contacts: EditableContact[]) => void;
  errors: FieldErrors;
};

export function ContactsField({ contacts, onChange, errors }: ContactsFieldProps) {
  function update(key: string, changes: Partial<CustomerContact>) {
    onChange(contacts.map((contact) => (contact.key === key ? { ...contact, ...changes } : contact)));
  }

  function remove(key: string) {
    const rest = contacts.filter((contact) => contact.key !== key);
    const hasPrimary = rest.some((contact) => contact.isPrimary);
    onChange(hasPrimary ? rest : rest.map((contact, index) => ({ ...contact, isPrimary: index === 0 })));
  }

  function add() {
    onChange([
      ...contacts,
      { key: crypto.randomUUID(), id: null, name: "", jobTitle: "", email: "", phone: "", mobile: "", notes: "", isPrimary: contacts.length === 0 },
    ]);
  }

  return (
    <div className="flex flex-col gap-6">
      {contacts.length === 0 && <p className="text-sm text-muted-foreground">Nog geen contactpersonen.</p>}
      {errors.contacts && <FieldError>{errors.contacts}</FieldError>}
      {contacts.map((contact, index) => (
        <fieldset key={contact.key} className="min-w-0 border p-6">
          <legend className="sr-only">Contactpersoon {index + 1}</legend>
          <div className="mb-6 flex items-center justify-between gap-4">
            {contact.isPrimary ? (
              <span className="type-label flex items-center gap-2"><StarIcon aria-hidden className="size-3.5 fill-current" /> Hoofdcontact</span>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={() => onChange(contacts.map((item) => ({ ...item, isPrimary: item.key === contact.key })))}
              >
                Maak hoofdcontact
              </Button>
            )}
            <Button type="button" variant="ghost" size="icon-xs" aria-label={`Verwijder contactpersoon ${contact.name || index + 1}`} onClick={() => remove(contact.key)}>
              <Trash2Icon />
            </Button>
          </div>
          <div className="grid gap-x-10 gap-y-8 sm:grid-cols-2">
            <TextField name={`contacts.${index}.name`} label="Naam" required value={contact.name} onChange={(event) => update(contact.key, { name: event.target.value })} error={errors[`contacts.${index}.name`]} />
            <TextField name={`contacts.${index}.jobTitle`} label="Functie" value={contact.jobTitle} onChange={(event) => update(contact.key, { jobTitle: event.target.value })} error={errors[`contacts.${index}.jobTitle`]} />
            <TextField name={`contacts.${index}.email`} label="E-mailadres" type="email" wide value={contact.email} onChange={(event) => update(contact.key, { email: event.target.value })} error={errors[`contacts.${index}.email`]} />
            <TextField name={`contacts.${index}.phone`} label="Telefoonnummer" type="tel" value={contact.phone} onChange={(event) => update(contact.key, { phone: event.target.value })} error={errors[`contacts.${index}.phone`]} />
            <TextField name={`contacts.${index}.mobile`} label="Mobiel nummer" type="tel" value={contact.mobile} onChange={(event) => update(contact.key, { mobile: event.target.value })} error={errors[`contacts.${index}.mobile`]} />
            <TextareaField
              name={`contacts.${index}.notes`}
              label="Notities"
              description="Bijvoorbeeld verjaardag of bereikbaarheid. Alleen voor intern gebruik."
              value={contact.notes}
              onChange={(event) => update(contact.key, { notes: event.target.value })}
              error={errors[`contacts.${index}.notes`]}
            />
          </div>
        </fieldset>
      ))}
      <Button type="button" variant="outline" size="sm" className="self-start" onClick={add}>
        <PlusIcon data-icon="inline-start" /> Contactpersoon toevoegen
      </Button>
    </div>
  );
}
