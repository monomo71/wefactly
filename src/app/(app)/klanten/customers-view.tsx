"use client";

import { useState } from "react";
import { PencilIcon, PlusIcon, Trash2Icon, UsersIcon } from "lucide-react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/template/confirm-dialog";
import { DataTable, type Column } from "@/components/template/data-table";
import { EmptyState } from "@/components/template/empty-state";
import { FormSection, SelectField, TextareaField, TextField } from "@/components/template/form";
import { FormPanel } from "@/components/template/form-panel";
import { Page } from "@/components/template/page";
import { StatTiles } from "@/components/template/stat-tiles";
import { Button } from "@/components/ui/button";

import { customerGroups, customerSchema, type Customer, type CustomerInput } from "./customer";

const columns: Column<Customer>[] = [
  {
    id: "number",
    header: "Nummer",
    cell: (customer) => <span className="text-muted-foreground tabular-nums">{customer.number}</span>,
    sortValue: (customer) => customer.number,
  },
  {
    id: "name",
    header: "Naam",
    cell: (customer) => <span className="font-medium">{customer.name}</span>,
    sortValue: (customer) => customer.name,
  },
  { id: "contact", header: "Contactpersoon", cell: (customer) => customer.contact || "-", sortValue: (customer) => customer.contact },
  { id: "email", header: "E-mail", cell: (customer) => customer.email || "-", sortValue: (customer) => customer.email },
  { id: "phone", header: "Telefoon", cell: (customer) => customer.phone || "-", sortValue: (customer) => customer.phone },
  { id: "city", header: "Plaats", cell: (customer) => customer.city || "-", sortValue: (customer) => customer.city },
];

type Errors = Partial<Record<keyof CustomerInput, string>>;

export function CustomersView({ initialCustomers }: { initialCustomers: Customer[] }) {
  const [customers, setCustomers] = useState(initialCustomers);
  const [panelOpen, setPanelOpen] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState<Customer | null>(null);

  function openPanel(customer: Customer | null) {
    setEditing(customer);
    setErrors({});
    setPanelOpen(true);
  }

  function save(data: FormData) {
    const result = customerSchema.safeParse(Object.fromEntries(data));
    if (!result.success) {
      const next: Errors = {};
      for (const issue of result.error.issues) {
        next[issue.path[0] as keyof CustomerInput] ??= issue.message;
      }
      setErrors(next);
      return;
    }

    if (editing) {
      setCustomers((current) => current.map((item) => (item.id === editing.id ? { ...item, ...result.data } : item)));
      toast.success("Klant bijgewerkt");
    } else {
      const highest = Math.max(0, ...customers.map((item) => Number(item.number.replace(/\D/g, ""))));
      setCustomers((current) => [
        { ...result.data, id: crypto.randomUUID(), number: `KLT-${String(highest + 1).padStart(4, "0")}` },
        ...current,
      ]);
      toast.success("Klant toegevoegd");
    }
    setPanelOpen(false);
  }

  const newButton = (
    <Button size="sm" onClick={() => openPanel(null)}>
      <PlusIcon data-icon="inline-start" /> Nieuwe klant
    </Button>
  );

  return (
    <Page title="Klanten" description="Klantenbestand en relatiebeheer" actions={newButton}>
      <StatTiles
        stats={[
          { label: "Totaal", value: customers.length },
          ...customerGroups.map((group) => ({
            label: group.label,
            value: customers.filter((customer) => customer.group === group.value).length,
          })),
        ]}
      />

      <DataTable
        rows={customers}
        columns={columns}
        getRowId={(customer) => customer.id}
        getRowLabel={(customer) => customer.name}
        getSearchText={(customer) => [customer.number, customer.name, customer.contact, customer.email, customer.phone, customer.city].join(" ")}
        searchPlaceholder="Zoek klanten"
        filters={<p className="text-xs text-muted-foreground">Voorbeeldgegevens, na verversen beginnen ze opnieuw.</p>}
        rowActions={[
          { label: "Bewerken", icon: PencilIcon, onClick: openPanel },
          {
            label: "Verwijderen",
            icon: Trash2Icon,
            onClick: (customer) => {
              setDeleting(customer);
              setDeleteOpen(true);
            },
          },
        ]}
        emptyState={
          <EmptyState icon={UsersIcon} title="Nog geen klanten" description="Voeg je eerste klant toe om te beginnen." action={newButton} />
        }
      />

      <FormPanel
        open={panelOpen}
        onOpenChange={setPanelOpen}
        title={editing ? editing.name : "Nieuwe klant"}
        description={editing ? editing.number : "Klantgegevens en adres"}
        onSubmit={save}
      >
        <FormSection title="Algemeen">
          <TextField name="name" label="Naam" required defaultValue={editing?.name} error={errors.name} />
          <SelectField name="group" label="Klantgroep" required options={customerGroups} defaultValue={editing?.group ?? "zakelijk"} error={errors.group} />
          <TextField name="contact" label="Contactpersoon" defaultValue={editing?.contact} />
          <TextField name="email" label="E-mailadres" type="email" defaultValue={editing?.email} error={errors.email} />
          <TextField name="phone" label="Telefoonnummer" type="tel" defaultValue={editing?.phone} />
        </FormSection>
        <FormSection title="Adres">
          <TextField name="street" label="Straat en huisnummer" wide defaultValue={editing?.street} />
          <TextField name="zipCode" label="Postcode" defaultValue={editing?.zipCode} />
          <TextField name="city" label="Plaats" defaultValue={editing?.city} />
        </FormSection>
        <FormSection title="Notities">
          <TextareaField name="notes" label="Interne notities" description="Komt nooit op een offerte of factuur." defaultValue={editing?.notes} />
        </FormSection>
      </FormPanel>

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Klant verwijderen?"
        description={`${deleting?.name ?? "Deze klant"} wordt definitief verwijderd.`}
        confirmLabel="Verwijderen"
        onConfirm={() => {
          setCustomers((current) => current.filter((item) => item.id !== deleting?.id));
          setDeleteOpen(false);
          toast.success("Klant verwijderd");
        }}
      />
    </Page>
  );
}
