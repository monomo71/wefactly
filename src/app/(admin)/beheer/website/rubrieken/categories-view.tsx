"use client";

import { useState, useTransition } from "react";
import { ArrowDownIcon, ArrowUpIcon, PencilIcon, TagsIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/template/confirm-dialog";
import { type Column, DataTable } from "@/components/template/data-table";
import { EmptyState } from "@/components/template/empty-state";
import { FormSection, SelectField, TextareaField, TextField } from "@/components/template/form";
import { FormPanel } from "@/components/template/form-panel";
import { Page } from "@/components/template/page";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/lib/action-result";
import type { FormResult } from "@/lib/form-result";
import type { CategoryRow } from "@/lib/website/library";

import { movePosition } from "../actions";
import { deleteCategory, saveCategory } from "../library-actions";

const kinds = { article: "Kennisbank", question: "Veelgestelde vragen" };

const columns: Column<CategoryRow>[] = [
  { id: "name", header: "Rubriek", cell: (row) => <span className="font-medium">{row.name}</span>, sortValue: (row) => row.name },
  { id: "kind", header: "Hoort bij", cell: (row) => kinds[row.kind], sortValue: (row) => kinds[row.kind] },
  { id: "items", header: "Aantal", cell: (row) => row.itemCount, sortValue: (row) => row.itemCount, align: "right" },
];

/** De indeling van de kennisbank en de veelgestelde vragen. */
export function CategoriesView({ categories }: { categories: CategoryRow[] }) {
  const [panel, setPanel] = useState<{ open: boolean; key: number; row?: CategoryRow }>({ open: false, key: 0 });
  const [deleting, setDeleting] = useState<CategoryRow | null>(null);
  const [result, setResult] = useState<FormResult>({ ok: true });
  const [pending, startTransition] = useTransition();
  const errors = result.ok ? {} : (result.errors ?? {});

  function open(row?: CategoryRow) {
    setResult({ ok: true });
    setPanel(({ key }) => ({ open: true, key: key + 1, row }));
  }

  function save(data: FormData) {
    startTransition(async () => {
      const next = await saveCategory(panel.row?.id ?? null, data);
      setResult(next);
      if (!next.ok) return;
      toast.success("Opgeslagen");
      setPanel((current) => ({ ...current, open: false }));
    });
  }

  function run(action: () => Promise<ActionResult>, done: string) {
    startTransition(async () => {
      const next = await action();
      if (next.ok) toast.success(done);
      else toast.error(next.message);
    });
  }

  return (
    <Page title="Rubrieken" description="Indeling van de kennisbank en de vragen" actions={<Button size="sm" onClick={() => open()}>Nieuwe rubriek</Button>}>
      <DataTable
        rows={categories}
        columns={columns}
        getRowId={(row) => row.id}
        getRowLabel={(row) => `${row.name}, ${kinds[row.kind]}`}
        getSearchText={(row) => `${row.name} ${kinds[row.kind]}`}
        searchPlaceholder="Zoek rubrieken"
        rowActions={[
          { label: "Bewerken", icon: PencilIcon, onClick: open },
          { label: "Omhoog", icon: ArrowUpIcon, onClick: (row) => run(() => movePosition("category", row.id, -1), "Volgorde aangepast") },
          { label: "Omlaag", icon: ArrowDownIcon, onClick: (row) => run(() => movePosition("category", row.id, 1), "Volgorde aangepast") },
          { label: "Verwijderen", icon: Trash2Icon, onClick: setDeleting },
        ]}
        emptyState={<EmptyState icon={TagsIcon} title="Geen rubrieken gevonden" description="Pas je zoekwoord aan of voeg een rubriek toe." />}
      />
      <FormPanel key={panel.key} open={panel.open} onOpenChange={(next) => setPanel((current) => ({ ...current, open: next }))} title={panel.row ? panel.row.name : "Nieuwe rubriek"} description={panel.row ? kinds[panel.row.kind] : "Voor de kennisbank of de vragen"} pending={pending} error={result.ok ? undefined : result.message} onSubmit={save}>
        <FormSection title="Rubriek">
          <TextField name="name" label="Naam" required maxLength={60} defaultValue={panel.row?.name} error={errors.name} />
          {!panel.row && <SelectField name="kind" label="Hoort bij" options={Object.entries(kinds).map(([value, label]) => ({ value, label }))} defaultValue="article" error={errors.kind} />}
          <TextareaField name="description" label="Omschrijving" rows={2} maxLength={200} defaultValue={panel.row?.description} description="Eén zin. Staat in de kennisbank naast de artikelen." error={errors.description} />
        </FormSection>
      </FormPanel>
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(next) => !next && setDeleting(null)}
        title="Rubriek verwijderen?"
        description={deleting?.itemCount ? `Wat erin staat (${deleting.itemCount}) blijft bestaan en komt op de website onder Overig.` : `${deleting?.name ?? "Deze rubriek"} wordt verwijderd.`}
        confirmLabel="Verwijderen"
        onConfirm={() => {
          if (!deleting) return;
          const { id } = deleting;
          setDeleting(null);
          run(() => deleteCategory(id), "Rubriek verwijderd");
        }}
      />
    </Page>
  );
}
