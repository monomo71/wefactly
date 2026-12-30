"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArchiveIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";

import { type Column, DataTable } from "@/components/template/data-table";
import { EmptyState } from "@/components/template/empty-state";
import { ExportPanel } from "@/components/template/export-panel";
import { HelpSteps } from "@/components/template/help-steps";
import { Page } from "@/components/template/page";
import { StatusPill, type Tone } from "@/components/template/status-pill";
import { Button } from "@/components/ui/button";
import type { ExportRow } from "@/lib/export/service";
import { formatSize } from "@/lib/file-size";

import { downloadAdministration, removeFailedExport } from "./actions";

const statuses: Record<ExportRow["status"], { label: string; tone: Tone }> = {
  running: { label: "Bezig", tone: "blue" },
  done: { label: "Gedownload", tone: "green" },
  failed: { label: "Niet afgerond", tone: "red" },
};

function describe(row: ExportRow) {
  if (row.status === "running") return `${row.documentsDone} van ${row.documents} pdf's`;
  if (row.status === "failed") return "-";
  const documents = row.documentsDone - row.documentsFailed;
  return `${documents} pdf${documents === 1 ? "" : "'s"}, ${formatSize(row.sizeBytes)}${row.documentsFailed ? `. ${row.documentsFailed} mislukt, zie Leesmij.txt` : ""}`;
}

const columns: Column<ExportRow>[] = [
  { id: "createdAt", header: "Moment", cell: (row) => <span className="font-medium">{row.createdLabel}</span>, sortValue: (row) => row.createdAt },
  { id: "period", header: "Periode", cell: (row) => row.period, sortValue: (row) => row.period },
  {
    id: "by",
    header: "Door",
    cell: (row) => (
      <span className="flex max-w-72 flex-col whitespace-normal">
        <span>{row.createdByName}</span>
        {row.reason && <span className="text-xs wrap-anywhere text-muted-foreground">{row.reason}</span>}
      </span>
    ),
    sortValue: (row) => row.createdByName,
  },
  { id: "contents", header: "Inhoud", cell: describe, sortValue: (row) => row.sizeBytes },
  { id: "status", header: "Status", cell: (row) => <StatusPill tone={statuses[row.status].tone}>{statuses[row.status].label}</StatusPill>, sortValue: (row) => statuses[row.status].label },
];

export function AdministrationView({ years, exports, canDownload }: { years: number[]; exports: ExportRow[]; canDownload: boolean }) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [panel, setPanel] = useState({ open: false, key: 0 });
  function remove(row: ExportRow) {
    startTransition(async () => {
      const result = await removeFailedExport(row.id);
      if (result.ok) toast.success("Uit het overzicht gehaald");
      else toast.error(result.message);
    });
  }
  const isRunning = exports.some((row) => row.status === "running");

  useEffect(() => {
    if (!isRunning) return;
    const timer = setInterval(() => router.refresh(), 2000);
    return () => clearInterval(timer);
  }, [isRunning, router]);

  return (
    <Page
      title="Back-up"
      description="Je hele administratie in één bestand"
      actions={canDownload && <Button size="sm" disabled={isRunning} onClick={() => setPanel(({ key }) => ({ open: true, key: key + 1 }))}>{isRunning ? "Bezig..." : "Back-up downloaden"}</Button>}
    >
      <HelpSteps
        title="Dit zit erin"
        steps={[
          "Een Excel-bestand met klanten, contactpersonen, producten, offertes, facturen, btw, betalingen en verstuurde mails.",
          "Dezelfde gegevens als losse CSV-bestanden, om in een ander programma te laden.",
          "Al je facturen en verstuurde offertes als pdf, per jaar in een eigen map.",
          "Je logo en productafbeeldingen, als je alles downloadt.",
        ]}
        note="Het bestand is om zelf te bewaren of aan je boekhouder te geven. Je kunt het niet terugzetten in weFactly. Er staan gegevens van klanten in, dus bewaar het op een veilige plek."
      />
      {canDownload ? (
        <DataTable
          rows={exports}
          columns={columns}
          getRowId={(row) => row.id}
          getRowLabel={(row) => `${row.period}, ${row.createdLabel}`}
          getSearchText={(row) => `${row.createdLabel} ${row.period} ${row.createdByName}`}
          searchPlaceholder="Zoek downloads"
          rowActions={[{ label: "Verwijderen", icon: Trash2Icon, isVisible: (row) => row.status === "failed" && !row.byPlatform, onClick: remove }]}
          emptyState={<EmptyState icon={ArchiveIcon} title="Nog niets gedownload" description="Hier zie je straks wie wanneer een back-up heeft gedownload." />}
        />
      ) : (
        <p className="text-sm text-muted-foreground">Alleen een eigenaar of beheerder kan een back-up downloaden.</p>
      )}
      <ExportPanel key={panel.key} open={panel.open} onOpenChange={(open) => setPanel((current) => ({ ...current, open }))} title="Back-up" years={years} action={downloadAdministration} onStarted={() => router.refresh()} />
    </Page>
  );
}
