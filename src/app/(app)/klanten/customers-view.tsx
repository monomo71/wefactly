"use client";

import { useState, useTransition } from "react";
import { EyeIcon, PencilIcon, PlusIcon, Trash2Icon, UsersIcon } from "lucide-react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/template/confirm-dialog";
import { DataTable, type Column } from "@/components/template/data-table";
import { EmptyState } from "@/components/template/empty-state";
import { GroupFilter } from "@/components/template/group-filter";
import { Page } from "@/components/template/page";
import { StatTiles } from "@/components/template/stat-tiles";
import { Button } from "@/components/ui/button";

import { deleteCustomer } from "./actions";
import type { Customer, CustomerGroup } from "./customer";
import { CustomerCard } from "./customer-card";
import { CustomerPanel } from "./customer-panel";

const primaryContact = (customer: Customer) => customer.contacts.find((contact) => contact.isPrimary);
const emailOf = (customer: Customer) => customer.email || primaryContact(customer)?.email || "";
const phoneOf = (customer: Customer) => {
  const contact = primaryContact(customer);
  return customer.phone || customer.mobile || contact?.phone || contact?.mobile || "";
};

const columns: Column<Customer>[] = [
  {
    id: "number",
    header: "Nummer",
    cell: (customer) => <span className="text-muted-foreground tabular-nums">{customer.number}</span>,
    sortValue: (customer) => customer.number,
  },
  { id: "name", header: "Bedrijfsnaam", cell: (customer) => <span className="font-medium">{customer.name}</span>, sortValue: (customer) => customer.name },
  {
    id: "contact",
    header: "Contactpersoon",
    cell: (customer) => primaryContact(customer)?.name ?? "-",
    sortValue: (customer) => primaryContact(customer)?.name ?? "",
  },
  { id: "email", header: "E-mail", cell: (customer) => emailOf(customer) || "-", sortValue: emailOf },
  { id: "phone", header: "Telefoon", cell: (customer) => phoneOf(customer) || "-", sortValue: phoneOf },
  { id: "city", header: "Plaats", cell: (customer) => customer.city || "-", sortValue: (customer) => customer.city },
];

type CustomersViewProps = { customers: Customer[]; groups: CustomerGroup[]; defaultPaymentTermDays: number };

export function CustomersView({ customers, groups, defaultPaymentTermDays }: CustomersViewProps) {
  // Een nieuw nummer per keer openen geeft elk paneel een schone start.
  const [panel, setPanel] = useState<{ open: boolean; key: number; customer: Customer | null }>({ open: false, key: 0, customer: null });
  const [viewer, setViewer] = useState<{ open: boolean; customer: Customer | null }>({ open: false, customer: null });
  const [groupFilter, setGroupFilter] = useState("");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState<Customer | null>(null);
  const [, startTransition] = useTransition();

  const openPanel = (customer: Customer | null) => setPanel((current) => ({ open: true, key: current.key + 1, customer }));
  const largestGroups = groups
    .map((group) => ({ label: group.name, value: customers.filter((customer) => customer.groupId === group.id).length }))
    .toSorted((a, b) => b.value - a.value)
    .slice(0, 3);
  const visible = groupFilter ? customers.filter((customer) => customer.groupId === groupFilter) : customers;

  function remove() {
    if (!deleting) return;
    startTransition(async () => {
      const result = await deleteCustomer(deleting.id);
      setDeleteOpen(false);
      if (result.ok) toast.success("Klant verwijderd");
      else toast.error(result.message);
    });
  }

  const newButton = (
    <Button size="sm" onClick={() => openPanel(null)}>
      <PlusIcon data-icon="inline-start" /> Nieuwe klant
    </Button>
  );

  return (
    <Page title="Klanten" description="Klantenbestand en relatiebeheer" actions={newButton}>
      <StatTiles stats={[{ label: "Totaal", value: customers.length }, ...largestGroups]} />

      <DataTable
        rows={visible}
        columns={columns}
        getRowId={(customer) => customer.id}
        getRowLabel={(customer) => customer.name}
        getSearchText={(customer) =>
          [
            customer.number,
            customer.name,
            customer.email,
            customer.invoiceEmail,
            customer.phone,
            customer.mobile,
            customer.city,
            ...customer.contacts.flatMap((contact) => [contact.name, contact.email, contact.phone, contact.mobile]),
          ].join(" ")
        }
        searchPlaceholder="Zoek klanten"
        filters={<GroupFilter label="Filter op klantgroep" groups={groups} value={groupFilter} onValueChange={setGroupFilter} />}
        rowActions={[
          { label: "Bekijken", icon: EyeIcon, onClick: (customer) => setViewer({ open: true, customer }) },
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
          customers.length === 0 ? (
            <EmptyState icon={UsersIcon} title="Nog geen klanten" description="Voeg je eerste klant toe om te beginnen." action={newButton} />
          ) : (
            <EmptyState icon={UsersIcon} title="Geen klanten" description="Er zitten nog geen klanten in deze groep." />
          )
        }
      />

      <CustomerCard
        open={viewer.open}
        onOpenChange={(open) => setViewer((current) => ({ ...current, open }))}
        customer={viewer.customer}
        groups={groups}
        defaultPaymentTermDays={defaultPaymentTermDays}
        onEdit={(customer) => {
          setViewer((current) => ({ ...current, open: false }));
          openPanel(customer);
        }}
      />

      <CustomerPanel
        key={panel.key}
        open={panel.open}
        onOpenChange={(open) => setPanel((current) => ({ ...current, open }))}
        customer={panel.customer}
        groups={groups}
        defaultPaymentTermDays={defaultPaymentTermDays}
      />

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Klant verwijderen?"
        description={`${deleting?.name ?? "Deze klant"} wordt definitief verwijderd, met alle contactpersonen.`}
        confirmLabel="Verwijderen"
        onConfirm={remove}
      />
    </Page>
  );
}
