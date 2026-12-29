"use client";

import { useState, useTransition } from "react";
import { PencilIcon, PlusIcon, TagsIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/template/confirm-dialog";
import { DataTable, type Column } from "@/components/template/data-table";
import { EmptyState } from "@/components/template/empty-state";
import { FormSection, TextField } from "@/components/template/form";
import { FormPanel } from "@/components/template/form-panel";
import { Page } from "@/components/template/page";
import { Button } from "@/components/ui/button";
import type { FormResult } from "@/lib/form-result";

import { deleteCustomerGroup, saveCustomerGroup } from "./actions";

type Group = { id: string; name: string; customerCount: number };

const columns: Column<Group>[] = [
  { id: "name", header: "Naam", cell: (group) => <span className="font-medium">{group.name}</span>, sortValue: (group) => group.name },
  { id: "customers", header: "Klanten", cell: (group) => group.customerCount, sortValue: (group) => group.customerCount },
];

export function CustomerGroupsView({ groups, canEdit }: { groups: Group[]; canEdit: boolean }) {
  const [panelOpen, setPanelOpen] = useState(false);
  const [editing, setEditing] = useState<Group | null>(null);
  const [result, setResult] = useState<FormResult>({ ok: true });
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState<Group | null>(null);
  const [pending, startTransition] = useTransition();

  function openPanel(group: Group | null) {
    setEditing(group);
    setResult({ ok: true });
    setPanelOpen(true);
  }

  function save(data: FormData) {
    startTransition(async () => {
      const next = await saveCustomerGroup(editing?.id ?? null, { name: String(data.get("name")) });
      setResult(next);
      if (!next.ok) return;
      toast.success(editing ? "Klantgroep bijgewerkt" : "Klantgroep toegevoegd");
      setPanelOpen(false);
    });
  }

  function remove() {
    if (!deleting) return;
    startTransition(async () => {
      const next = await deleteCustomerGroup(deleting.id);
      setDeleteOpen(false);
      if (next.ok) toast.success("Klantgroep verwijderd");
      else toast.error(next.message);
    });
  }

  const newButton = canEdit && (
    <Button size="sm" onClick={() => openPanel(null)}>
      <PlusIcon data-icon="inline-start" /> Nieuwe groep
    </Button>
  );

  return (
    <Page title="Klantgroepen" description="Groepen om klanten in te delen" actions={newButton}>
      <DataTable
        rows={groups}
        columns={columns}
        getRowId={(group) => group.id}
        getRowLabel={(group) => group.name}
        getSearchText={(group) => group.name}
        searchPlaceholder="Zoek groepen"
        rowActions={
          canEdit
            ? [
                { label: "Bewerken", icon: PencilIcon, onClick: openPanel },
                {
                  label: "Verwijderen",
                  icon: Trash2Icon,
                  onClick: (group) => {
                    setDeleting(group);
                    setDeleteOpen(true);
                  },
                },
              ]
            : []
        }
        emptyState={<EmptyState icon={TagsIcon} title="Nog geen groepen" description="Maak groepen om je klanten in te delen." action={newButton} />}
      />
      <FormPanel
        open={panelOpen}
        onOpenChange={setPanelOpen}
        title={editing ? editing.name : "Nieuwe groep"}
        description="Klantgroep"
        pending={pending}
        error={result.ok ? undefined : result.message}
        onSubmit={save}
      >
        <FormSection title="Algemeen">
          <TextField name="name" label="Naam" required defaultValue={editing?.name} error={result.ok ? undefined : result.errors?.name} />
        </FormSection>
      </FormPanel>
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Klantgroep verwijderen?"
        description={
          deleting?.customerCount
            ? `${deleting.name} wordt verwijderd. De klanten blijven bestaan (${deleting.customerCount}), maar hebben daarna geen groep.`
            : `${deleting?.name ?? "Deze groep"} wordt verwijderd.`
        }
        confirmLabel="Verwijderen"
        onConfirm={remove}
      />
    </Page>
  );
}
