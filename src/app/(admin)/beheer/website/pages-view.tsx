"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowDownIcon, ArrowUpIcon, CopyIcon, EyeIcon, EyeOffIcon, HistoryIcon, PencilIcon, SendIcon, SettingsIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/template/confirm-dialog";
import { type Column, DataTable } from "@/components/template/data-table";
import { EmptyState } from "@/components/template/empty-state";
import { FormSection, SelectField, TextField } from "@/components/template/form";
import { FormPanel } from "@/components/template/form-panel";
import { Page } from "@/components/template/page";
import { StatusPill } from "@/components/template/status-pill";
import { DetailSection, ViewPanel } from "@/components/template/view-panel";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/lib/action-result";
import { formatDate } from "@/lib/dates";
import type { FormResult } from "@/lib/form-result";
import { pageTemplates, type TemplateId } from "@/lib/website/defaults";
import { isFixedSlug, toSlug } from "@/lib/website/shared";
import type { SitePageRow } from "@/lib/website/store";

import { createPage, deletePage, loadVersions, movePosition, publishPages, restorePage, unpublishPage } from "./actions";
import { helpedLabel } from "./helped-label";
import { type Kind, nouns, PageSettingsPanel, type SiteInfo } from "./page-settings-panel";

const statusOf = (page: SitePageRow) => (page.hasChanges ? ({ label: "Online, met nieuw concept", tone: "amber" } as const) : page.isPublished ? ({ label: "Online", tone: "green" } as const) : ({ label: "Concept", tone: "neutral" } as const));

const titleColumn = (kind: Kind): Column<SitePageRow> => ({ id: "title", header: nouns[kind].one, cell: (page) => <span className="font-medium">{page.title}</span>, sortValue: (page) => page.title });
const extraColumns: Record<Kind, Column<SitePageRow>[]> = {
  page: [{ id: "slug", header: "Adres", cell: (page) => `/${page.path}`, sortValue: (page) => page.path }],
  article: [
    { id: "category", header: "Rubriek", cell: (page) => page.categoryName ?? "Geen", sortValue: (page) => page.categoryName ?? "" },
    { id: "helped", header: "Hielp", cell: helpedLabel, sortValue: (page) => page.helpedCount / Math.max(1, page.helpedCount + page.notHelpedCount), align: "right" },
  ],
  post: [{ id: "date", header: "Datum", cell: (page) => (page.postedOn ? formatDate(page.postedOn) : "Bij publiceren"), sortValue: (page) => page.postedOn ?? "9999" }],
};
const lastColumns: Column<SitePageRow>[] = [
  { id: "status", header: "Status", cell: (page) => <StatusPill tone={statusOf(page).tone}>{statusOf(page).label}</StatusPill>, sortValue: (page) => statusOf(page).label },
  { id: "saved", header: "Laatst gewijzigd", cell: (page) => page.savedLabel, sortValue: (page) => page.savedAt },
];

type Version = Awaited<ReturnType<typeof loadVersions>>[number];
type Confirm = { page: SitePageRow; kind: "delete" | "unpublish" } | { kind: "publishAll" };

type PagesViewProps = {
  kind: Kind;
  title: string;
  description: string;
  pages: SitePageRow[];
  site: SiteInfo;
  categories?: { id: string; name: string }[];
  /** Knoppen links van de knop voor een nieuwe pagina. */
  actions?: React.ReactNode;
  children?: React.ReactNode;
};

/** Overzicht van pagina's, artikelen of blogberichten, met alles om ze te beheren. */
export function PagesView({ kind, title: heading, description, pages, site, categories = [], actions, children }: PagesViewProps) {
  const noun = nouns[kind];
  const router = useRouter();
  const [creating, setCreating] = useState<{ open: boolean; key: number; copyOf?: SitePageRow }>({ open: false, key: 0 });
  const [title, setTitle] = useState("");
  const [template, setTemplate] = useState<TemplateId>("landing");
  const [settings, setSettings] = useState<{ open: boolean; key: number; page?: SitePageRow }>({ open: false, key: 0 });
  const [history, setHistory] = useState<{ open: boolean; page?: SitePageRow; versions: Version[] }>({ open: false, versions: [] });
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [result, setResult] = useState<FormResult>({ ok: true });
  const [pending, startTransition] = useTransition();
  const categoryOptions = [{ value: "", label: "Geen rubriek" }, ...categories.map(({ id, name }) => ({ value: id, label: name }))];
  const errors = result.ok ? {} : (result.errors ?? {});
  const message = result.ok ? undefined : result.message;
  const edit = (page: SitePageRow) => router.push(`/beheer/website/${page.id}`);

  function run(action: () => Promise<ActionResult>, done: string) {
    startTransition(async () => {
      const next = await action();
      if (next.ok) toast.success(done);
      else toast.error(next.message);
    });
  }

  const drafts = pages.filter((page) => !page.isPublished);

  function openCreate(copyOf?: SitePageRow) {
    setResult({ ok: true });
    setTitle(copyOf ? `${copyOf.title} kopie` : "");
    setCreating(({ key }) => ({ open: true, key: key + 1, copyOf }));
  }

  function create(data: FormData) {
    data.set("kind", kind);
    if (creating.copyOf) data.set("copyOf", creating.copyOf.id);
    startTransition(async () => {
      const next = await createPage(data);
      setResult(next.ok ? { ok: true } : next);
      if (next.ok) router.push(`/beheer/website/${next.id}`);
    });
  }

  function openHistory(page: SitePageRow) {
    startTransition(async () => setHistory({ open: true, page, versions: await loadVersions(page.id) }));
  }

  function restore(version: Version) {
    if (!history.page) return;
    const { page } = history;
    startTransition(async () => {
      const next = await restorePage(page.id, version.id);
      if (!next.ok) return void toast.error(next.message);
      toast.success("Teruggezet als concept. Bekijk hem en publiceer als het klopt.");
      edit(page);
    });
  }

  return (
    <Page
      title={heading}
      description={description}
      actions={
        <>
          {actions}
          {kind !== "page" && drafts.length > 1 && <Button size="sm" variant="outline" disabled={pending} onClick={() => setConfirm({ kind: "publishAll" })}>Alles publiceren</Button>}
          <Button size="sm" onClick={() => openCreate()}>{noun.new}</Button>
        </>
      }
    >
      {children}
      <DataTable
        rows={pages}
        columns={[titleColumn(kind), ...extraColumns[kind], ...lastColumns.slice(0, kind === "article" ? 1 : 2)]}
        getRowId={(page) => page.id}
        getRowLabel={(page) => page.title}
        getSearchText={(page) => `${page.title} ${page.path} ${page.categoryName ?? ""}`}
        searchPlaceholder={`Zoek ${noun.many}`}
        rowActions={[
          { label: "Bewerken", icon: PencilIcon, onClick: edit },
          { label: "Voorbeeld", icon: EyeIcon, onClick: (page) => window.open(`/website/voorbeeld/${page.id}`, "_blank") },
          { label: "Publiceren", icon: SendIcon, isVisible: (page) => !page.isPublished || page.hasChanges, onClick: (page) => run(() => publishPages([page.id]), `${noun.one} gepubliceerd`) },
          { label: "Instellingen", icon: SettingsIcon, onClick: (page) => setSettings(({ key }) => ({ open: true, key: key + 1, page })) },
          { label: "Omhoog", isExtra: true, icon: ArrowUpIcon, isVisible: () => kind === "article", onClick: (page) => run(() => movePosition("article", page.id, -1), "Volgorde aangepast") },
          { label: "Omlaag", isExtra: true, icon: ArrowDownIcon, isVisible: () => kind === "article", onClick: (page) => run(() => movePosition("article", page.id, 1), "Volgorde aangepast") },
          { label: "Versies", isExtra: true, icon: HistoryIcon, onClick: openHistory },
          { label: "Dupliceren", isExtra: true, icon: CopyIcon, onClick: openCreate },
          { label: "Offline halen", isExtra: true, icon: EyeOffIcon, onClick: (page) => setConfirm({ page, kind: "unpublish" }), isVisible: (page) => page.isPublished && (page.slug !== "" || page.kind !== "page") },
          { label: "Verwijderen", isExtra: true, icon: Trash2Icon, onClick: (page) => setConfirm({ page, kind: "delete" }), isVisible: (page) => page.kind !== "page" || !isFixedSlug(page.slug) },
        ]}
        emptyState={<EmptyState icon={PencilIcon} title={`Geen ${noun.many} gevonden`} description="Pas je zoekwoord aan of maak er een." />}
      />
      <FormPanel key={`nieuw-${creating.key}`} open={creating.open} onOpenChange={(open) => setCreating((current) => ({ ...current, open }))} title={creating.copyOf ? `${noun.one} dupliceren` : noun.new} description={creating.copyOf ? `Kopie van ${creating.copyOf.title}` : "Bezoekers zien hem pas als je publiceert"} submitLabel="Maken en bewerken" pending={pending} error={message} onSubmit={create}>
        <FormSection title={noun.one}>
          <TextField name="title" label={kind === "page" ? "Naam" : "Titel"} required maxLength={100} value={title} onChange={(event) => setTitle(event.target.value)} error={errors.title} />
          <TextField name="slug" label="Adres" placeholder={toSlug(title) || "voor-zzpers"} description="Laat leeg om de naam te gebruiken." error={errors.slug} />
          {!creating.copyOf && kind === "article" && <SelectField name="categoryId" label="Rubriek" options={categoryOptions} defaultValue={categories[0]?.id ?? ""} />}
          {!creating.copyOf && kind === "page" && <SelectField name="template" label="Beginnen met" options={Object.entries(pageTemplates).map(([value, { label }]) => ({ value, label }))} value={template} onValueChange={(value) => setTemplate(value as TemplateId)} description={pageTemplates[template].description} />}
        </FormSection>
      </FormPanel>
      <PageSettingsPanel key={`instellingen-${settings.key}`} open={settings.open} onOpenChange={(open) => setSettings((current) => ({ ...current, open }))} page={settings.page} categories={categories} site={site} />
      <ViewPanel open={history.open} onOpenChange={(open) => setHistory((current) => ({ ...current, open }))} title="Versies" description={history.page?.title ?? ""}>
        <DetailSection title="Eerder gepubliceerd">
          {history.versions.length === 0 && <p className="text-sm text-muted-foreground">{noun.this} is nog niet gepubliceerd.</p>}
          <ul>
            {history.versions.map((version, index) => (
              <li key={version.id} className="flex items-center justify-between gap-6 border-b py-4 text-sm">
                <span><span className="font-medium">{version.label}</span><span className="block text-muted-foreground">{version.name}{index === 0 && history.page?.isPublished && ", staat nu online"}</span></span>
                <Button size="sm" variant="outline" disabled={pending} aria-label={`Terugzetten: ${version.label}`} onClick={() => restore(version)}>Terugzetten</Button>
              </li>
            ))}
          </ul>
        </DetailSection>
      </ViewPanel>
      <ConfirmDialog
        open={confirm !== null}
        onOpenChange={(open) => !open && setConfirm(null)}
        title={confirm?.kind === "delete" ? `${noun.one} verwijderen?` : confirm?.kind === "publishAll" ? "Alles publiceren?" : `${noun.one} offline halen?`}
        description={
          confirm?.kind === "publishAll"
            ? `Je hebt ${drafts.length} ${noun.many} die nog niet online staan. Bezoekers zien ze daarna allemaal.`
            : confirm?.kind === "delete"
              ? `${confirm.page.title} en alle versies verdwijnen. Dit kun je niet terugdraaien.`
              : `Bezoekers zien ${confirm?.page.title ?? noun.this.toLowerCase()} niet meer. Links ernaartoe verdwijnen ook. Je concept blijft staan.`
        }
        confirmLabel={confirm?.kind === "delete" ? "Verwijderen" : confirm?.kind === "publishAll" ? "Publiceren" : "Offline halen"}
        destructive={confirm?.kind === "delete"}
        onConfirm={() => {
          if (!confirm) return;
          setConfirm(null);
          if (confirm.kind === "publishAll") return run(() => publishPages(drafts.map((page) => page.id)), "Alles is gepubliceerd");
          const { page } = confirm;
          run(() => (confirm.kind === "delete" ? deletePage(page.id) : unpublishPage(page.id)), confirm.kind === "delete" ? `${noun.one} verwijderd` : `${noun.one} staat offline`);
        }}
      />
    </Page>
  );
}
