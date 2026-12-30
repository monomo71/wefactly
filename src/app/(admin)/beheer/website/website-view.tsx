"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CopyIcon, EyeIcon, EyeOffIcon, HistoryIcon, PencilIcon, SettingsIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/template/confirm-dialog";
import { type Column, DataTable } from "@/components/template/data-table";
import { EmptyState } from "@/components/template/empty-state";
import { FormSection, SelectField, SwitchField, TextareaField, TextField } from "@/components/template/form";
import { FormPanel } from "@/components/template/form-panel";
import { Notice } from "@/components/template/notice";
import { Page } from "@/components/template/page";
import { StatusPill } from "@/components/template/status-pill";
import { DetailSection, ViewPanel } from "@/components/template/view-panel";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/lib/action-result";
import type { FormResult } from "@/lib/form-result";
import { pageTemplates, type TemplateId } from "@/lib/website/defaults";
import { toSlug } from "@/lib/website/shared";
import type { SitePageRow } from "@/lib/website/store";

import { createPage, deletePage, loadVersions, restorePage, savePageSettings, toggleSite, unpublishPage } from "./actions";

const statusOf = (page: SitePageRow) => (page.hasChanges ? ({ label: "Online, met nieuw concept", tone: "amber" } as const) : page.isPublished ? ({ label: "Online", tone: "green" } as const) : ({ label: "Concept", tone: "neutral" } as const));

const columns: Column<SitePageRow>[] = [
  { id: "title", header: "Pagina", cell: (page) => <span className="font-medium">{page.title}</span>, sortValue: (page) => page.title },
  { id: "slug", header: "Adres", cell: (page) => `/${page.slug}`, sortValue: (page) => page.slug },
  { id: "status", header: "Status", cell: (page) => <StatusPill tone={statusOf(page).tone}>{statusOf(page).label}</StatusPill>, sortValue: (page) => statusOf(page).label },
  { id: "saved", header: "Laatst gewijzigd", cell: (page) => page.savedLabel, sortValue: (page) => page.savedAt },
];

type Version = Awaited<ReturnType<typeof loadVersions>>[number];
type Confirm = { page: SitePageRow; kind: "delete" | "unpublish" };

/** Alle pagina's van de openbare website. */
export function WebsiteView({ isEnabled, pages, frame }: { isEnabled: boolean; pages: SitePageRow[]; frame: SitePageRow }) {
  const router = useRouter();
  const [creating, setCreating] = useState<{ open: boolean; key: number; copyOf?: SitePageRow }>({ open: false, key: 0 });
  const [title, setTitle] = useState("");
  const [template, setTemplate] = useState<TemplateId>("landing");
  const [settings, setSettings] = useState<{ open: boolean; key: number; page?: SitePageRow }>({ open: false, key: 0 });
  const [history, setHistory] = useState<{ open: boolean; page?: SitePageRow; versions: Version[] }>({ open: false, versions: [] });
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [result, setResult] = useState<FormResult>({ ok: true });
  const [pending, startTransition] = useTransition();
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

  function openCreate(copyOf?: SitePageRow) {
    setResult({ ok: true });
    setTitle(copyOf ? `${copyOf.title} kopie` : "");
    setCreating(({ key }) => ({ open: true, key: key + 1, copyOf }));
  }

  function create(data: FormData) {
    if (creating.copyOf) data.set("copyOf", creating.copyOf.id);
    startTransition(async () => {
      const next = await createPage(data);
      setResult(next.ok ? { ok: true } : next);
      if (next.ok) router.push(`/beheer/website/${next.id}`);
    });
  }

  function saveSettings(data: FormData) {
    if (!settings.page) return;
    const { id } = settings.page;
    startTransition(async () => {
      const next = await savePageSettings(id, data);
      setResult(next);
      if (!next.ok) return;
      toast.success("Opgeslagen");
      setSettings((current) => ({ ...current, open: false }));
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
      title="Website"
      description="De openbare website van weFactly"
      actions={
        <>
          <Button size="sm" variant="outline" disabled={pending} onClick={() => run(() => toggleSite(!isEnabled), isEnabled ? "De website staat uit" : "De website staat aan")}>{isEnabled ? "Website uitzetten" : "Website aanzetten"}</Button>
          <Button size="sm" variant="outline" onClick={() => edit(frame)}>Menu en onderkant</Button>
          <Button size="sm" onClick={() => openCreate()}>Nieuwe pagina</Button>
        </>
      }
    >
      <Notice tone="neutral" title={isEnabled ? "De website staat aan" : "De website staat uit"}>
        {isEnabled ? (
          <Link href="/" target="_blank" className="underline underline-offset-4">Bekijk de website</Link>
        ) : (
          "Bezoekers komen meteen op de inlogpagina. Publiceer eerst de homepage en zet hem dan aan."
        )}
      </Notice>
      <DataTable
        rows={pages}
        columns={columns}
        getRowId={(page) => page.id}
        getRowLabel={(page) => page.title}
        getSearchText={(page) => `${page.title} ${page.slug}`}
        searchPlaceholder="Zoek pagina's"
        rowActions={[
          { label: "Bewerken", icon: PencilIcon, onClick: edit },
          { label: "Voorbeeld", icon: EyeIcon, onClick: (page) => window.open(`/website/voorbeeld/${page.id}`, "_blank") },
          { label: "Instellingen", icon: SettingsIcon, onClick: (page) => { setResult({ ok: true }); setSettings(({ key }) => ({ open: true, key: key + 1, page })); } },
          { label: "Versies", icon: HistoryIcon, onClick: openHistory },
          { label: "Dupliceren", icon: CopyIcon, onClick: openCreate },
          { label: "Offline halen", icon: EyeOffIcon, onClick: (page) => setConfirm({ page, kind: "unpublish" }), isVisible: (page) => page.isPublished && page.slug !== "" },
          { label: "Verwijderen", icon: Trash2Icon, onClick: (page) => setConfirm({ page, kind: "delete" }), isVisible: (page) => page.slug !== "" },
        ]}
        emptyState={<EmptyState icon={PencilIcon} title="Geen pagina's gevonden" description="Pas je zoekwoord aan of maak een nieuwe pagina." />}
      />
      <FormPanel key={`nieuw-${creating.key}`} open={creating.open} onOpenChange={(open) => setCreating((current) => ({ ...current, open }))} title={creating.copyOf ? "Pagina dupliceren" : "Nieuwe pagina"} description={creating.copyOf ? `Kopie van ${creating.copyOf.title}` : "Bezoekers zien hem pas als je publiceert"} submitLabel="Maken en bewerken" pending={pending} error={message} onSubmit={create}>
        <FormSection title="Pagina">
          <TextField name="title" label="Naam" required maxLength={100} value={title} onChange={(event) => setTitle(event.target.value)} error={errors.title} />
          <TextField name="slug" label="Adres" placeholder={toSlug(title) || "voor-zzpers"} description="Laat leeg om de naam te gebruiken." error={errors.slug} />
          {!creating.copyOf && <SelectField name="template" label="Beginnen met" options={Object.entries(pageTemplates).map(([value, { label }]) => ({ value, label }))} value={template} onValueChange={(value) => setTemplate(value as TemplateId)} description={pageTemplates[template].description} />}
        </FormSection>
      </FormPanel>
      <FormPanel key={`instellingen-${settings.key}`} open={settings.open} onOpenChange={(open) => setSettings((current) => ({ ...current, open }))} title="Instellingen" description={settings.page?.title ?? ""} pending={pending} error={message} onSubmit={saveSettings}>
        {settings.page && (
          <>
            <FormSection title="Pagina">
              <TextField name="title" label="Naam" required maxLength={100} defaultValue={settings.page.title} error={errors.title} />
              {settings.page.slug !== "" && <TextField name="slug" label="Adres" required defaultValue={settings.page.slug} description="Pas dit liever niet aan als de pagina al online staat. Het oude adres werkt dan niet meer." error={errors.slug} />}
            </FormSection>
            <FormSection title="In Google en bij delen">
              <TextField name="seoTitle" label="Titel" wide maxLength={120} defaultValue={settings.page.seoTitle} description="Ongeveer 60 tekens is het beste. [prijs] en [gratis] worden vanzelf ingevuld." error={errors.seoTitle} />
              <TextareaField name="seoDescription" label="Omschrijving" wide maxLength={300} rows={3} defaultValue={settings.page.seoDescription} description="Eén of twee zinnen, ongeveer 155 tekens." error={errors.seoDescription} />
              <SwitchField name="isHidden" label="Verbergen voor zoekmachines" description="Handig voor een landingspagina die alleen bij een advertentie hoort." defaultChecked={settings.page.isHidden} />
            </FormSection>
          </>
        )}
      </FormPanel>
      <ViewPanel open={history.open} onOpenChange={(open) => setHistory((current) => ({ ...current, open }))} title="Versies" description={history.page?.title ?? ""}>
        <DetailSection title="Eerder gepubliceerd">
          {history.versions.length === 0 && <p className="text-sm text-muted-foreground">Deze pagina is nog niet gepubliceerd.</p>}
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
        title={confirm?.kind === "delete" ? "Pagina verwijderen?" : "Pagina offline halen?"}
        description={confirm?.kind === "delete" ? `${confirm.page.title} en alle versies verdwijnen. Dit kun je niet terugdraaien.` : `Bezoekers zien ${confirm?.page.title ?? "deze pagina"} niet meer. Links ernaartoe in het menu en onderaan verdwijnen ook. Je concept blijft staan.`}
        confirmLabel={confirm?.kind === "delete" ? "Verwijderen" : "Offline halen"}
        destructive={confirm?.kind === "delete"}
        onConfirm={() => {
          if (!confirm) return;
          const { page, kind } = confirm;
          setConfirm(null);
          run(() => (kind === "delete" ? deletePage(page.id) : unpublishPage(page.id)), kind === "delete" ? "Pagina verwijderd" : "Pagina staat offline");
        }}
      />
    </Page>
  );
}
