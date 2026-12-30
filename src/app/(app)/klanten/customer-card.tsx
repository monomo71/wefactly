"use client";

import { PencilIcon, StarIcon } from "lucide-react";

import { DetailList, DetailSection, ViewPanel } from "@/components/template/view-panel";
import { Button } from "@/components/ui/button";
import { countries } from "@/lib/countries";

import { type Customer, type CustomerGroup, customerKinds } from "./customer";

type CustomerCardProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customer: Customer | null;
  groups: CustomerGroup[];
  defaultPaymentTermDays: number;
  onEdit: (customer: Customer) => void;
};

const mailTo = (email: string) => (email ? `mailto:${email}` : undefined);
const callTo = (phone: string) => (phone ? `tel:${phone.replace(/[^\d+]/g, "")}` : undefined);

/** Alle gegevens van een klant op één kaart. */
export function CustomerCard({ open, onOpenChange, customer, groups, defaultPaymentTermDays, onEdit }: CustomerCardProps) {
  return (
    <ViewPanel
      open={open}
      onOpenChange={onOpenChange}
      title={customer?.name ?? ""}
      description={customer?.number ?? ""}
      actions={
        customer && (
          <Button size="sm" onClick={() => onEdit(customer)}>
            <PencilIcon data-icon="inline-start" /> Bewerken
          </Button>
        )
      }
    >
      {customer && (
        <>
          <DetailSection title="Klant">
            <DetailList
              items={[
                { label: "E-mailadres", value: customer.email, href: mailTo(customer.email) },
                { label: "Website", value: customer.website },
                { label: "Telefoonnummer", value: customer.phone, href: callTo(customer.phone) },
                { label: "Mobiel nummer", value: customer.mobile, href: callTo(customer.mobile) },
                { label: "Soort klant", value: customerKinds.find((kind) => kind.value === customer.kind)?.label ?? "" },
                { label: "Klantgroep", value: groups.find((group) => group.id === customer.groupId)?.name ?? "" },
                {
                  label: "Adres",
                  value: [customer.street, [customer.zipCode, customer.city].filter(Boolean).join(" "), countries.find((country) => country.value === customer.country)?.label]
                    .filter(Boolean)
                    .join("\n"),
                },
              ]}
            />
          </DetailSection>
          <DetailSection title="Contactpersonen">
            {customer.contacts.length === 0 && <p className="text-sm text-muted-foreground">Nog geen contactpersonen.</p>}
            <div className="flex flex-col gap-6">
              {customer.contacts.map((contact) => (
                <article key={contact.id} className="flex flex-col gap-6 border p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h4 className="font-medium wrap-anywhere">{contact.name}</h4>
                    {contact.isPrimary && (
                      <span className="type-label flex items-center gap-2"><StarIcon aria-hidden className="size-3.5 fill-current" /> Hoofdcontact</span>
                    )}
                  </div>
                  <DetailList
                    items={[
                      { label: "Functie", value: contact.jobTitle },
                      { label: "E-mailadres", value: contact.email, href: mailTo(contact.email) },
                      { label: "Telefoonnummer", value: contact.phone, href: callTo(contact.phone) },
                      { label: "Mobiel nummer", value: contact.mobile, href: callTo(contact.mobile) },
                      ...(contact.notes ? [{ label: "Notities", value: contact.notes, wide: true }] : []),
                    ]}
                  />
                </article>
              ))}
            </div>
          </DetailSection>
          <DetailSection title="Financieel">
            <DetailList
              items={[
                { label: "E-mailadres voor facturen", value: customer.invoiceEmail, href: mailTo(customer.invoiceEmail), wide: true },
                { label: "KVK-nummer", value: customer.cocNumber },
                { label: "Btw-nummer", value: customer.vatNumber },
                { label: "IBAN", value: customer.iban },
                {
                  label: "Betaaltermijn",
                  value: customer.paymentTermDays === null ? `${defaultPaymentTermDays} dagen (standaard)` : `${customer.paymentTermDays} dagen`,
                },
                { label: "Automatische herinneringen", value: customer.autoReminders ? "Aan" : "Uit" },
              ]}
            />
          </DetailSection>
          <DetailSection title="Interne notities">
            <p className="text-sm wrap-anywhere whitespace-pre-line">{customer.notes || "-"}</p>
          </DetailSection>
        </>
      )}
    </ViewPanel>
  );
}
