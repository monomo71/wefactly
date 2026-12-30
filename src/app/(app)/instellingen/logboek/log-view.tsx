"use client";

import { useState, useTransition } from "react";
import { ExternalLinkIcon, EyeIcon, HistoryIcon } from "lucide-react";
import { toast } from "sonner";

import { DataTable, type Column } from "@/components/template/data-table";
import { EmptyState } from "@/components/template/empty-state";
import { Page } from "@/components/template/page";
import { StatusPill } from "@/components/template/status-pill";
import { DetailList, DetailSection, ViewPanel } from "@/components/template/view-panel";
import { Button } from "@/components/ui/button";
import type { MailLogEntry, MailLogRow } from "@/lib/mail/log";
import { getDefinition, mailTemplates, type TemplateKind } from "@/lib/mail/templates";

import { loadLogEntry } from "./actions";

const kinds = { quote: "Offerte", invoice: "Factuur", invitation: "Uitnodiging" };
const isTemplate = (value: string): value is TemplateKind => value in mailTemplates;
const titleOf = (row: MailLogRow) => (isTemplate(row.template) ? getDefinition(row.template).title : kinds[row.kind]);
const timeZone = "Europe/Amsterdam";
const short = new Intl.DateTimeFormat("nl-NL", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone });
const exact = new Intl.DateTimeFormat("nl-NL", { dateStyle: "full", timeStyle: "long", timeZone });

const columns: Column<MailLogRow>[] = [
  { id: "sentAt", header: "Moment", cell: (row) => <span className="tabular-nums">{short.format(row.sentAt)}</span>, sortValue: (row) => row.sentAt },
  {
    id: "kind",
    header: "Wat",
    cell: (row) => (
      <span className="flex flex-col">
        <span className="font-medium">{titleOf(row)}</span>
        {row.documentNumber && <span className="text-xs text-muted-foreground">{row.documentNumber}</span>}
      </span>
    ),
    sortValue: (row) => `${titleOf(row)} ${row.documentNumber}`,
  },
  { id: "recipients", header: "Aan", cell: (row) => <span className="block max-w-60 truncate">{row.recipients}</span>, sortValue: (row) => row.recipients },
  {
    id: "status",
    header: "Status",
    cell: (row) => <StatusPill tone={row.status === "sent" ? "green" : "red"}>{row.status === "sent" ? "Verzonden" : "Mislukt"}</StatusPill>,
    sortValue: (row) => row.status,
  },
];

export function LogView({ rows }: { rows: MailLogRow[] }) {
  const [viewer, setViewer] = useState<{ open: boolean; entry: MailLogEntry | null }>({ open: false, entry: null });
  const [pending, startTransition] = useTransition();
  const { entry } = viewer;

  function show(row: MailLogRow) {
    if (pending) return;
    startTransition(async () => {
      const found = await loadLogEntry(row.id);
      if (found) setViewer({ open: true, entry: found });
      else toast.error("Deze regel is niet gevonden.");
    });
  }

  return (
    <Page title="Logboek" description="Alle verstuurde offertes, facturen en uitnodigingen">
      <DataTable
        rows={rows}
        columns={columns}
        getRowId={(row) => row.id}
        getRowLabel={(row) => `${titleOf(row)} ${row.documentNumber} aan ${row.recipients}`}
        getSearchText={(row) => [titleOf(row), row.documentNumber, row.recipients, row.subject].join(" ")}
        searchPlaceholder="Zoek in het logboek"
        rowActions={[{ label: "Bekijken", icon: EyeIcon, onClick: show }]}
        emptyState={<EmptyState icon={HistoryIcon} title="Nog niets verstuurd" description="Elke mail die je verstuurt komt hier te staan." />}
      />
      <ViewPanel
        open={viewer.open}
        onOpenChange={(open) => setViewer((current) => ({ ...current, open }))}
        title={entry?.subject ?? ""}
        description={entry?.status === "failed" ? "Niet verzonden" : "Verzonden"}
        actions={
          entry?.attachmentHash && (
            <Button variant="outline" size="sm" nativeButton={false} render={<a href={`/api/logboek/${entry.id}`} target="_blank" rel="noreferrer" />}>
              <ExternalLinkIcon data-icon="inline-start" /> Verstuurde pdf openen
            </Button>
          )
        }
      >
        {entry && (
          <>
            <DetailSection title="Verzending">
              <DetailList
                items={[
                  { label: "Moment", value: exact.format(entry.sentAt), wide: true },
                  { label: "Aan", value: entry.recipients },
                  { label: "Van", value: entry.fromAddress },
                  { label: "Verstuurd door", value: entry.sentByName },
                  { label: "Bijlage", value: entry.attachmentName },
                  ...(entry.rejected ? [{ label: "Geweigerd door de mailserver", value: entry.rejected, wide: true }] : []),
                  ...(entry.error ? [{ label: "Waarom het mislukte", value: entry.error, wide: true }] : []),
                ]}
              />
            </DetailSection>
            <DetailSection title="Bericht">
              <p className="text-sm wrap-anywhere whitespace-pre-line">{entry.body || "-"}</p>
            </DetailSection>
            <DetailSection title="Technisch bewijs">
              <DetailList
                items={[
                  { label: "Antwoord van de mailserver", value: entry.serverResponse, wide: true },
                  { label: "Bericht-id", value: entry.messageId, wide: true },
                  { label: "Controlegetal van de pdf (SHA-256)", value: entry.attachmentHash, wide: true },
                ]}
              />
              <p className="mt-6 text-xs text-muted-foreground">Dit laat zien dat de mailserver het bericht heeft aangenomen. Of de ontvanger het heeft gelezen, is hiermee niet te zien.</p>
            </DetailSection>
          </>
        )}
      </ViewPanel>
    </Page>
  );
}
