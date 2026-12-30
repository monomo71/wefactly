"use client";

import { useState, useTransition } from "react";
import { ArrowDownIcon, ArrowUpIcon, CircleHelpIcon, PencilIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";

import { ComboboxField } from "@/components/template/combobox-field";
import { ConfirmDialog } from "@/components/template/confirm-dialog";
import { type Column, DataTable } from "@/components/template/data-table";
import { EmptyState } from "@/components/template/empty-state";
import { FormSection, SelectField, SwitchField, TextareaField, TextField } from "@/components/template/form";
import { FormPanel } from "@/components/template/form-panel";
import { Page } from "@/components/template/page";
import { StatusPill } from "@/components/template/status-pill";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/lib/action-result";
import type { FormResult } from "@/lib/form-result";
import type { QuestionRow } from "@/lib/website/library";

import { movePosition } from "../actions";
import { helpedLabel } from "../helped-label";
import { deleteQuestion, saveQuestion } from "../library-actions";

const columns: Column<QuestionRow>[] = [
  { id: "question", header: "Vraag", cell: (row) => <span className="font-medium">{row.question}</span>, sortValue: (row) => row.question },
  { id: "category", header: "Rubriek", cell: (row) => row.categoryName ?? "Geen", sortValue: (row) => row.categoryName ?? "" },
  { id: "helped", header: "Hielp", cell: helpedLabel, sortValue: (row) => row.helpedCount / Math.max(1, row.helpedCount + row.notHelpedCount), align: "right" },
  { id: "status", header: "Status", cell: (row) => <StatusPill tone={row.isPublished ? "green" : "neutral"}>{row.isPublished ? "Zichtbaar" : "Verborgen"}</StatusPill>, sortValue: (row) => Number(row.isPublished) },
];

type QuestionsViewProps = { questions: QuestionRow[]; categories: { id: string; name: string }[]; pages: { path: string; title: string }[]; children?: React.ReactNode };

/** Veelgestelde vragen toevoegen, aanpassen en op volgorde zetten. */
export function QuestionsView({ questions, categories, pages, children }: QuestionsViewProps) {
  const [panel, setPanel] = useState<{ open: boolean; key: number; row?: QuestionRow }>({ open: false, key: 0 });
  const [more, setMore] = useState("");
  const [deleting, setDeleting] = useState<QuestionRow | null>(null);
  const [result, setResult] = useState<FormResult>({ ok: true });
  const [pending, startTransition] = useTransition();
  const errors = result.ok ? {} : (result.errors ?? {});

  function open(row?: QuestionRow) {
    setResult({ ok: true });
    setMore(row?.moreHref ?? "");
    setPanel(({ key }) => ({ open: true, key: key + 1, row }));
  }

  function save(data: FormData) {
    data.set("moreHref", more);
    startTransition(async () => {
      const next = await saveQuestion(panel.row?.id ?? null, data);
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
    <Page title="Vragen" description="Veelgestelde vragen met een kort antwoord" actions={<Button size="sm" onClick={() => open()}>Nieuwe vraag</Button>}>
      {children}
      <DataTable
        rows={questions}
        columns={columns}
        getRowId={(row) => row.id}
        getRowLabel={(row) => row.question}
        getSearchText={(row) => `${row.question} ${row.answer} ${row.categoryName ?? ""}`}
        searchPlaceholder="Zoek vragen"
        rowActions={[
          { label: "Bewerken", icon: PencilIcon, onClick: open },
          { label: "Omhoog", icon: ArrowUpIcon, onClick: (row) => run(() => movePosition("question", row.id, -1), "Volgorde aangepast") },
          { label: "Omlaag", icon: ArrowDownIcon, onClick: (row) => run(() => movePosition("question", row.id, 1), "Volgorde aangepast") },
          { label: "Verwijderen", icon: Trash2Icon, onClick: setDeleting },
        ]}
        emptyState={<EmptyState icon={CircleHelpIcon} title="Geen vragen gevonden" description="Pas je zoekwoord aan of voeg een vraag toe." />}
      />
      <FormPanel key={panel.key} open={panel.open} onOpenChange={(next) => setPanel((current) => ({ ...current, open: next }))} title={panel.row ? "Vraag bewerken" : "Nieuwe vraag"} description="Je wijziging staat na opslaan meteen op de website" pending={pending} error={result.ok ? undefined : result.message} onSubmit={save}>
        <FormSection title="Vraag">
          <TextField name="question" label="Vraag" required wide maxLength={200} defaultValue={panel.row?.question} error={errors.question} />
          <TextareaField name="answer" label="Antwoord" required rows={6} maxLength={2000} defaultValue={panel.row?.answer} description="Geef in de eerste zin al antwoord. [prijs] en [gratis] worden vanzelf ingevuld." error={errors.answer} />
          <SelectField name="categoryId" label="Rubriek" options={[{ value: "", label: "Geen rubriek" }, ...categories.map(({ id, name }) => ({ value: id, label: name }))]} defaultValue={panel.row ? (panel.row.categoryId ?? "") : (categories[0]?.id ?? "")} error={errors.categoryId} />
          <ComboboxField label="Lees meer in" placeholder="Zoek een pagina of artikel" options={[{ value: "", label: "Geen link" }, ...pages.map(({ path, title }) => ({ value: path, label: title }))]} value={more} onValueChange={setMore} error={errors.moreHref} />
          <SwitchField name="isPublished" label="Zichtbaar op de website" defaultChecked={panel.row?.isPublished ?? true} />
        </FormSection>
      </FormPanel>
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(next) => !next && setDeleting(null)}
        title="Vraag verwijderen?"
        description={`${deleting?.question ?? "Deze vraag"} verdwijnt van de website. Dit kun je niet terugdraaien.`}
        confirmLabel="Verwijderen"
        onConfirm={() => {
          if (!deleting) return;
          const { id } = deleting;
          setDeleting(null);
          run(() => deleteQuestion(id), "Vraag verwijderd");
        }}
      />
    </Page>
  );
}
