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

import { deleteGroup, type GroupKind, saveGroup } from "./group-actions";

type Group = { id: string; name: string; itemCount: number };

type GroupsViewProps = {
  kind: GroupKind;
  title: string;
  description: string;
  /** Wat er in een groep zit, bijvoorbeeld "Klanten". */
  itemsLabel: string;
  /** Hoe één regel en meer regels heten. */
  noun?: string;
  nounPlural?: string;
  groups: Group[];
  canEdit: boolean;
};

export function GroupsView({ kind, title, description, itemsLabel, noun = "groep", nounPlural = "groepen", groups, canEdit }: GroupsViewProps) {
  const Noun = noun.charAt(0).toUpperCase() + noun.slice(1);
  const columns: Column<Group>[] = [
    { id: "name", header: "Naam", cell: (group) => <span className="font-medium">{group.name}</span>, sortValue: (group) => group.name },
    { id: "items", header: itemsLabel, cell: (group) => group.itemCount, sortValue: (group) => group.itemCount },
  ];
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
      const next = await saveGroup(kind, editing?.id ?? null, { name: String(data.get("name")) });
      setResult(next);
      if (!next.ok) return;
      toast.success(`${Noun} ${editing ? "bijgewerkt" : "toegevoegd"}`);
      setPanelOpen(false);
    });
  }

  function remove() {
    if (!deleting) return;
    startTransition(async () => {
      const next = await deleteGroup(kind, deleting.id);
      setDeleteOpen(false);
      if (next.ok) toast.success(`${Noun} verwijderd`);
      else toast.error(next.message);
    });
  }

  const newButton = canEdit && (
    <Button size="sm" onClick={() => openPanel(null)}>
      <PlusIcon data-icon="inline-start" /> Nieuwe {noun}
    </Button>
  );

  return (
    <Page title={title} description={description} actions={newButton}>
      <DataTable
        rows={groups}
        columns={columns}
        getRowId={(group) => group.id}
        getRowLabel={(group) => group.name}
        getSearchText={(group) => group.name}
        searchPlaceholder={`Zoek ${nounPlural}`}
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
        emptyState={<EmptyState icon={TagsIcon} title={`Nog geen ${nounPlural}`} description={`${description}.`} action={newButton} />}
      />
      <FormPanel
        open={panelOpen}
        onOpenChange={setPanelOpen}
        title={editing ? editing.name : `Nieuwe ${noun}`}
        description={title}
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
        title={`${Noun} verwijderen?`}
        description={
          deleting?.itemCount
            ? `${deleting.name} wordt verwijderd. De ${itemsLabel.toLowerCase()} blijven bestaan (${deleting.itemCount}), maar hebben daarna geen ${noun}.`
            : `${deleting?.name ?? `Deze ${noun}`} wordt verwijderd.`
        }
        confirmLabel="Verwijderen"
        onConfirm={remove}
      />
    </Page>
  );
}
