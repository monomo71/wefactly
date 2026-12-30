"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CloudUploadIcon, DatabaseBackupIcon, DownloadIcon, EyeIcon, HistoryIcon, ShieldCheckIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/template/confirm-dialog";
import { type Column, DataTable } from "@/components/template/data-table";
import { EmptyState } from "@/components/template/empty-state";
import { FormSection, TextField } from "@/components/template/form";
import { FormPanel } from "@/components/template/form-panel";
import { HelpSteps } from "@/components/template/help-steps";
import { Page } from "@/components/template/page";
import { StatTiles } from "@/components/template/stat-tiles";
import { StatusPill, type Tone } from "@/components/template/status-pill";
import { DetailList, DetailSection, ViewPanel } from "@/components/template/view-panel";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/lib/action-result";

import { checkBackup, confirmForBackups, copyBackup, createBackup, removeBackup, restoreBackup, resumeAutomation, searchBackups } from "./actions";

type Backup = {
  id: string;
  fileName: string;
  kind: "automatic" | "manual" | "safety" | "imported";
  status: "running" | "ok" | "failed" | "unchecked";
  message: string;
  createdAt: number;
  createdLabel: string;
  checkedLabel: string | null;
  sizeBytes: number;
  appVersion: string;
  contents: { label: string; total: number }[];
  isLocal: boolean;
  remote: "none" | "ok" | "failed";
  remoteMessage: string;
  createdByName: string;
};

type BackupsViewProps = {
  backups: Backup[];
  lastGood: { label: string; at: number } | null;
  now: number;
  automatic: boolean;
  hour: number;
  remoteEnabled: boolean;
  hasMail: boolean;
  isPaused: boolean;
};

const kinds = { automatic: "Automatisch", manual: "Zelf gemaakt", safety: "Vóór terugzetten", imported: "Geïmporteerd" };
const statuses: Record<Backup["status"], { label: string; tone: Tone }> = {
  running: { label: "Bezig", tone: "blue" },
  ok: { label: "Gecontroleerd", tone: "green" },
  failed: { label: "Mislukt", tone: "red" },
  unchecked: { label: "Niet gecontroleerd", tone: "amber" },
};
const remotes: Record<Backup["remote"], { label: string; tone: Tone }> = {
  none: { label: "Geen", tone: "neutral" },
  ok: { label: "Bewaard", tone: "green" },
  failed: { label: "Mislukt", tone: "red" },
};
const TWO_DAYS = 2 * 24 * 60 * 60 * 1000;

function formatSize(bytes: number) {
  if (bytes === 0) return "-";
  const units = ["B", "kB", "MB", "GB", "TB"];
  const step = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1000)));
  return `${(bytes / 1000 ** step).toLocaleString("nl-NL", { maximumFractionDigits: step > 1 ? 1 : 0 })} ${units[step]}`;
}

const columns: Column<Backup>[] = [
  { id: "createdAt", header: "Gemaakt op", cell: (row) => <span className="font-medium">{row.createdLabel}</span>, sortValue: (row) => row.createdAt },
  { id: "kind", header: "Soort", cell: (row) => kinds[row.kind], sortValue: (row) => kinds[row.kind] },
  { id: "status", header: "Controle", cell: (row) => <StatusPill tone={statuses[row.status].tone}>{statuses[row.status].label}</StatusPill>, sortValue: (row) => statuses[row.status].label },
  { id: "remote", header: "Kopie elders", cell: (row) => <StatusPill tone={remotes[row.remote].tone}>{remotes[row.remote].label}</StatusPill>, sortValue: (row) => remotes[row.remote].label },
  { id: "size", header: "Grootte", cell: (row) => formatSize(row.sizeBytes), sortValue: (row) => row.sizeBytes, align: "right" },
];

const hasFile = (row: Backup) => row.status !== "running" && (row.isLocal || row.remote === "ok");
type PanelState = { kind: "download" | "restore"; row: Backup } | { kind: "import" } | null;

export function BackupsView({ backups, lastGood, now, automatic, hour, remoteEnabled, hasMail, isPaused }: BackupsViewProps) {
  const router = useRouter();
  const [viewedId, setViewedId] = useState<string | null>(null);
  const [isViewing, setIsViewing] = useState(false);
  const [panel, setPanel] = useState<PanelState>(null);
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const [removing, setRemoving] = useState<Backup | null>(null);
  const [isRemoving, setIsRemoving] = useState(false);
  const [error, setError] = useState<string>();
  const [jobId, setJobId] = useState<string | null>(null);
  const [progress, setProgress] = useState("");
  const [pending, startTransition] = useTransition();
  const running = backups.find((row) => row.status === "running");
  const isRunning = running !== undefined;
  // De gegevens komen uit de lijst, zodat het paneel ook bijwerkt als een controle klaar is.
  const viewed = backups.find((row) => row.id === viewedId);

  useEffect(() => {
    if (!isRunning || jobId) return;
    const timer = setInterval(() => router.refresh(), 2000);
    return () => clearInterval(timer);
  }, [isRunning, jobId, router]);

  useEffect(() => {
    if (!jobId) return;
    const timer = setInterval(async () => {
      const response = await fetch(`/api/herstel/${jobId}`).catch(() => null);
      if (response?.status === 404) {
        setJobId(null);
        setError("De server is tussendoor opnieuw gestart. Kijk in de lijst of het terugzetten is gelukt.");
        return;
      }
      if (!response?.ok) return;
      const job: { state: "running" | "done" | "failed"; message: string } = await response.json();
      setProgress(job.message);
      // De sessie bestaat niet meer, dus opnieuw laden brengt je bij het inloggen.
      if (job.state === "done") window.location.reload();
      if (job.state === "failed") {
        setJobId(null);
        setError(job.message);
        router.refresh();
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [jobId, router]);

  function start(action: () => Promise<ActionResult>, success: string) {
    startTransition(async () => {
      const result = await action();
      if (result.ok) toast.success(success);
      else toast.error(result.message);
    });
  }

  function openPanel(next: PanelState) {
    setError(undefined);
    setIsViewing(false);
    setPanel(next);
    setIsPanelOpen(true);
  }

  function submit(data: FormData) {
    if (!panel) return;
    const password = String(data.get("password") ?? "");
    setError(undefined);
    startTransition(async () => {
      if (panel.kind === "restore") {
        const result = await restoreBackup(panel.row.id, password);
        if (!result.ok) return setError(result.message);
        setProgress("Back-up controleren in een proefdatabase");
        setJobId(result.jobId);
        return;
      }
      const file = data.get("file");
      if (panel.kind === "import" && !(file instanceof File && file.size > 0)) return setError("Kies een back-upbestand.");
      const confirmed = await confirmForBackups(password);
      if (!confirmed.ok) return setError(confirmed.message);
      if (panel.kind === "download") {
        window.open(`/api/beheer/back-ups/${panel.row.id}`, "_self");
      } else {
        const response = await fetch("/api/beheer/back-ups/importeren", { method: "POST", body: file, headers: { "content-type": "application/octet-stream" } }).catch(() => null);
        if (!response?.ok) {
          const answer: { message?: string } = (await response?.json().catch(() => null)) ?? {};
          return setError(answer.message ?? "Het bestand is niet aangekomen. Probeer het opnieuw.");
        }
        toast.success("Het bestand is binnen en wordt gecontroleerd");
        router.refresh();
      }
      setIsPanelOpen(false);
    });
  }

  const isRestoring = jobId !== null;
  const isOutdated = automatic && (!lastGood || now - lastGood.at > TWO_DAYS);
  const panelText = {
    download: { title: "Back-up downloaden", description: panel && "row" in panel ? panel.row.createdLabel : "", submit: "Downloaden" },
    restore: { title: "Back-up terugzetten", description: panel && "row" in panel ? panel.row.createdLabel : "", submit: "Terugzetten" },
    import: { title: "Back-up importeren", description: "Bestand van je computer", submit: "Importeren" },
  }[panel?.kind ?? "import"];

  return (
    <Page
      title="Back-ups"
      description={automatic ? `Elke nacht vanaf ${hour}:00 uur, met controle` : "Automatische back-ups staan uit"}
      actions={
        <>
          <Button size="sm" variant="outline" nativeButton={false} render={<Link href="/beheer/back-ups/instellingen" />}>Instellingen</Button>
          <Button size="sm" variant="outline" onClick={() => openPanel({ kind: "import" })}>Importeren</Button>
          <Button size="sm" disabled={pending || isRunning} onClick={() => start(createBackup, "De back-up is gestart")}>{isRunning ? "Bezig..." : "Back-up maken"}</Button>
        </>
      }
    >
      {isPaused && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-4 border border-destructive p-4 text-sm">
          <p className="max-w-3xl">
            Er is een back-up teruggezet. Automatische herinneringen en het ophalen van online betalingen staan daarom stil. Controleer eerst of de facturen en betalingen kloppen, anders krijgen klanten misschien twee keer dezelfde mail.
          </p>
          <Button size="sm" variant="outline" disabled={pending} onClick={() => start(resumeAutomation, "Automatische taken staan weer aan")}>Weer aanzetten</Button>
        </div>
      )}
      {isOutdated && !isRunning && (
        <p role="alert" className="border border-destructive p-4 text-sm">
          {lastGood ? "De laatste goede back-up is meer dan twee dagen oud." : "Er is nog geen goede back-up."} Maak er nu een met de knop Back-up maken.
        </p>
      )}
      <StatTiles
        stats={[
          { label: "Laatste goede back-up", value: lastGood?.label ?? "Nog geen" },
          { label: "Bewaard", value: backups.filter((row) => row.status === "ok").length, hint: `${formatSize(backups.reduce((total, row) => total + (row.isLocal ? row.sizeBytes : 0), 0))} op de server` },
          { label: "Kopie elders", value: remoteEnabled ? "Aan" : "Uit", hint: remoteEnabled ? undefined : "Zonder kopie ben je alles kwijt als de server stukgaat" },
          { label: "Mail bij problemen", value: hasMail ? "Aan" : "Uit", hint: hasMail ? "Naar alle beheerders van weFactly" : "Stel eerst E-mail in" },
        ]}
      />
      <DataTable
        rows={backups}
        columns={columns}
        getRowId={(row) => row.id}
        getRowLabel={(row) => `${kinds[row.kind]} ${row.createdLabel}`}
        getSearchText={(row) => `${row.createdLabel} ${kinds[row.kind]} ${statuses[row.status].label}`}
        searchPlaceholder="Zoek back-ups"
        filters={
          <Button
            size="sm"
            variant="outline"
            disabled={pending}
            onClick={() =>
              startTransition(async () => {
                const result = await searchBackups();
                if (!result.ok) toast.error(result.message);
                else toast.success(result.added === 0 ? "Alle back-ups staan al in de lijst" : `${result.added} back-up${result.added === 1 ? "" : "s"} gevonden`);
              })
            }
          >
            Lijst bijwerken
          </Button>
        }
        rowActions={[
          { label: "Bekijken", icon: EyeIcon, onClick: (row) => { setViewedId(row.id); setIsViewing(true); } },
          { label: "Downloaden", icon: DownloadIcon, isVisible: hasFile, onClick: (row) => openPanel({ kind: "download", row }) },
          { label: "Opnieuw controleren", icon: ShieldCheckIcon, isVisible: hasFile, onClick: (row) => start(() => checkBackup(row.id), "De controle is gestart") },
          { label: "Kopie elders maken", icon: CloudUploadIcon, isVisible: (row) => remoteEnabled && row.isLocal && row.status === "ok" && row.remote !== "ok", onClick: (row) => start(() => copyBackup(row.id), "De kopie is gestart") },
          { label: "Terugzetten", icon: HistoryIcon, isVisible: hasFile, onClick: (row) => openPanel({ kind: "restore", row }) },
          { label: "Verwijderen", icon: Trash2Icon, isVisible: (row) => row.status !== "running", onClick: (row) => { setRemoving(row); setIsRemoving(true); } },
        ]}
        emptyState={<EmptyState icon={DatabaseBackupIcon} title="Nog geen back-ups" description="Maak er nu een, of wacht tot vannacht." />}
      />

      <ViewPanel
        open={isViewing}
        onOpenChange={setIsViewing}
        title={viewed ? viewed.createdLabel : "Back-up"}
        description={viewed ? kinds[viewed.kind] : "Niet meer beschikbaar"}
        actions={
          viewed && hasFile(viewed) && (
            <>
              <Button size="sm" variant="outline" onClick={() => openPanel({ kind: "restore", row: viewed })}>Terugzetten</Button>
              <Button size="sm" onClick={() => openPanel({ kind: "download", row: viewed })}>Downloaden</Button>
            </>
          )
        }
      >
        {viewed && (
          <>
            <DetailSection title="Controle">
              <DetailList
                items={[
                  { label: "Uitkomst", value: statuses[viewed.status].label },
                  { label: "Gecontroleerd op", value: viewed.checkedLabel },
                  ...(viewed.message ? [{ label: viewed.status === "running" ? "Bezig met" : "Wat ging er mis", value: viewed.message, wide: true }] : []),
                  ...(viewed.status === "ok" ? [{ label: "Wat is gecontroleerd", value: "De back-up is echt teruggezet in een lege proefdatabase. Elke tabel en elk bestand is vergeleken met het moment waarop de back-up is gemaakt.", wide: true }] : []),
                ]}
              />
            </DetailSection>
            <DetailSection title="Inhoud">
              <DetailList items={viewed.contents.map(({ label, total }) => ({ label, value: total }))} />
            </DetailSection>
            <DetailSection title="Bestand">
              <DetailList
                items={[
                  { label: "Naam", value: viewed.fileName, wide: true },
                  { label: "Grootte", value: formatSize(viewed.sizeBytes) },
                  { label: "Versie van weFactly", value: viewed.appVersion },
                  { label: "Gemaakt door", value: viewed.createdByName },
                  { label: "Op de server", value: viewed.isLocal ? "Ja" : "Nee" },
                  { label: "Kopie elders", value: [remotes[viewed.remote].label, viewed.remoteMessage].filter(Boolean).join(". "), wide: true },
                ]}
              />
            </DetailSection>
          </>
        )}
      </ViewPanel>

      <FormPanel
        open={isPanelOpen}
        onOpenChange={(open) => !isRestoring && setIsPanelOpen(open)}
        title={panelText.title}
        description={panelText.description}
        submitLabel={panelText.submit}
        pending={pending || isRestoring}
        error={error}
        onSubmit={submit}
      >
        {isRestoring && <p role="status" className="mb-8 border p-4 text-sm">{progress}. Laat deze pagina open.</p>}
        {panel?.kind === "restore" && (
          <FormSection title="Wat gebeurt er">
            <HelpSteps
              title="Je zet alle bedrijven in één keer terug"
              steps={[
                "De back-up wordt eerst gecontroleerd in een proefdatabase. Klopt er iets niet, dan verandert er niets.",
                "Van de gegevens van nu wordt een back-up gemaakt. Daarmee kun je weer terug.",
                `Alles gaat terug naar ${panel.row.createdLabel}. Wat daarna is ingevoerd of gewijzigd, is weg.`,
                "Iedereen wordt uitgelogd en logt opnieuw in, met het wachtwoord van toen.",
                "Automatische herinneringen staan daarna stil, tot je ze op deze pagina weer aanzet.",
              ]}
              note="Doe dit op een rustig moment. Factuurnummers die na de back-up zijn gebruikt, worden opnieuw uitgegeven. Kijk dus na of klanten zulke facturen al hebben ontvangen."
            />
          </FormSection>
        )}
        {panel?.kind === "import" && (
          <FormSection title="Bestand">
            <TextField name="file" label="Back-upbestand" type="file" accept=".tar" required wide description="Een bestand dat op deze pagina is gedownload. Na het importeren staat het in de lijst; er wordt nog niets teruggezet." />
            <p className="text-sm text-muted-foreground sm:col-span-2">Importeer alleen bestanden die je zelf hebt gedownload. Een bestand van een ander kan schade aanrichten op je server.</p>
          </FormSection>
        )}
        {panel?.kind === "download" && (
          <p className="mb-8 max-w-3xl text-sm">
            In dit bestand staan de gegevens van alle bedrijven. Bewaar het op een veilige plek. Bewaar ook BETTER_AUTH_SECRET uit het bestand .env, maar ergens anders. Zonder die sleutel moeten wachtwoorden van mail en sleutels van Mollie na het terugzetten opnieuw worden ingevuld.
          </p>
        )}
        <FormSection title="Bevestigen">
          <TextField name="password" label="Je wachtwoord" type="password" autoComplete="current-password" required description="Voor de zekerheid, omdat het om de gegevens van alle bedrijven gaat." />
        </FormSection>
      </FormPanel>

      <ConfirmDialog
        open={isRemoving}
        onOpenChange={setIsRemoving}
        title="Back-up verwijderen?"
        description={`De back-up van ${removing?.createdLabel} verdwijnt van de server${removing?.remote === "ok" ? " en uit de opslag" : ""}. Dit kun je niet ongedaan maken.`}
        confirmLabel="Verwijderen"
        onConfirm={() => {
          setIsRemoving(false);
          if (removing) start(() => removeBackup(removing.id), "Back-up verwijderd");
        }}
      />
    </Page>
  );
}
