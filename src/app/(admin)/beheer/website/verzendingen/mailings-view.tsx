"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CircleStopIcon, EyeIcon, ListIcon, PauseIcon, PlayIcon, SendIcon } from "lucide-react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/template/confirm-dialog";
import { type Column, DataTable } from "@/components/template/data-table";
import { EmptyState } from "@/components/template/empty-state";
import { FormSection, TextField } from "@/components/template/form";
import { FormPanel } from "@/components/template/form-panel";
import { Notice } from "@/components/template/notice";
import { Page } from "@/components/template/page";
import { StatusPill } from "@/components/template/status-pill";
import { DetailList, DetailSection, ViewPanel } from "@/components/template/view-panel";
import { Button } from "@/components/ui/button";
import type { FormResult } from "@/lib/form-result";
import type { MailingRow } from "@/lib/newsletter-mailings";
import { audienceLabels } from "@/lib/newsletter-rules";

import { changeMailing, loadProblems, saveDailyMax } from "./actions";

const statuses = {
  scheduled: { label: "Ingepland", tone: "blue" },
  sending: { label: "Wordt verstuurd", tone: "amber" },
  paused: { label: "Gepauzeerd", tone: "red" },
  done: { label: "Verstuurd", tone: "green" },
  stopped: { label: "Gestopt", tone: "neutral" },
} as const;

const totalOf = ({ counts }: MailingRow) => counts.queued + counts.sending + counts.sent + counts.failed + counts.skipped;
const progress = (row: MailingRow) => (row.startedLabel ? `${row.counts.sent} van ${totalOf(row)}` : "Nog niet begonnen");
const isOpen = ({ status }: MailingRow) => status === "scheduled" || status === "sending" || status === "paused";

const columns: Column<MailingRow>[] = [
  { id: "subject", header: "Onderwerp", cell: (row) => <span className="font-medium">{row.subject}</span>, sortValue: (row) => row.subject },
  { id: "status", header: "Status", cell: (row) => <StatusPill tone={statuses[row.status].tone}>{statuses[row.status].label}</StatusPill>, sortValue: (row) => statuses[row.status].label },
  { id: "sent", header: "Verstuurd", cell: progress, sortValue: (row) => row.counts.sent },
  { id: "when", header: "Moment", cell: (row) => row.sendLabel, sortValue: (row) => row.sendAt },
];

type Problem = Awaited<ReturnType<typeof loadProblems>>[number];
type MailingsViewProps = { mailings: MailingRow[]; dailyMax: number; isLimited: boolean; isHeld: boolean };

/** Elke nieuwsbrief die is verstuurd of nog gaat, met hoe ver hij is. */
export function MailingsView({ mailings, dailyMax, isLimited, isHeld }: MailingsViewProps) {
  const router = useRouter();
  const [details, setDetails] = useState<{ open: boolean; id?: string; problems: Problem[] }>({ open: false, problems: [] });
  const [stopping, setStopping] = useState<MailingRow | null>(null);
  const [settings, setSettings] = useState<{ open: boolean; result?: FormResult }>({ open: false });
  const [pending, startTransition] = useTransition();
  const shown = mailings.find((row) => row.id === details.id);
  const isRunning = mailings.some((row) => row.status === "sending" || row.status === "scheduled");

  // De server verstuurt op de achtergrond, dus kijk af en toe hoe ver hij is.
  useEffect(() => {
    if (!isRunning) return;
    const timer = setInterval(() => document.visibilityState === "visible" && router.refresh(), 5000);
    return () => clearInterval(timer);
  }, [isRunning, router]);

  function change(id: string, kind: "pause" | "resume" | "stop", done: string) {
    startTransition(async () => {
      const result = await changeMailing(id, kind);
      if (result.ok) toast.success(done);
      else toast.error(result.message);
    });
  }

  return (
    <Page title="Verzendingen" description="Wat is verstuurd en wat nog komt" actions={<Button size="sm" variant="outline" onClick={() => setSettings({ open: true })}>Maximum per dag</Button>}>
      {isHeld && <Notice title="Er gaat nu niets weg">Er is een back-up teruggezet. Zet automatische berichten weer aan bij Back-ups.</Notice>}
      {isLimited && <Notice tone="neutral" title="Alleen naar jezelf">weFactly draait nu op je eigen computer. De afmeldlink werkt dan niet bij anderen, dus een nieuwsbrief gaat alleen naar beheerders die zich hebben aangemeld.</Notice>}
      <DataTable
        rows={mailings}
        columns={columns}
        getRowId={(row) => row.id}
        getRowLabel={(row) => row.subject}
        getSearchText={(row) => `${row.subject} ${statuses[row.status].label}`}
        searchPlaceholder="Zoek verzending"
        rowActions={[
          { label: "Bekijken", icon: ListIcon, onClick: (row) => startTransition(async () => setDetails({ open: true, id: row.id, problems: await loadProblems(row.id) })) },
          { label: "Mail openen", icon: EyeIcon, onClick: (row) => window.open(`/api/beheer/verzendingen/${row.id}`, "_blank") },
          { label: "Pauzeren", icon: PauseIcon, isVisible: (row) => row.status === "sending" || row.status === "scheduled", onClick: (row) => change(row.id, "pause", "De verzending staat op pauze") },
          { label: "Verdergaan", icon: PlayIcon, isVisible: (row) => row.status === "paused", onClick: (row) => change(row.id, "resume", "De verzending gaat verder") },
          { label: "Stoppen", icon: CircleStopIcon, isVisible: isOpen, onClick: setStopping },
        ]}
        emptyState={<EmptyState icon={SendIcon} title="Nog niets verstuurd" description="Kies bij Nieuwsbrieven een brief en klik op Versturen." />}
      />
      <ViewPanel open={details.open} onOpenChange={(open) => setDetails((current) => ({ ...current, open }))} title={shown?.subject ?? ""} description="Verzending">
        {shown && (
          <>
            {shown.note && <div className="mb-8"><Notice title={shown.status === "paused" ? "De verzending staat op pauze" : "De mailserver geeft een storing"}>{shown.note}</Notice></div>}
            <DetailSection title="Verzending">
              <DetailList
                items={[
                  { label: "Status", value: statuses[shown.status].label },
                  { label: "Aan wie", value: audienceLabels[shown.audience] },
                  { label: "Moment", value: shown.sendLabel },
                  { label: "Klaargezet door", value: shown.createdByName },
                  { label: "Begonnen", value: shown.startedLabel },
                  { label: "Klaar", value: shown.finishedLabel },
                ]}
              />
            </DetailSection>
            <DetailSection title="Ontvangers">
              <DetailList items={[{ label: "Verstuurd", value: shown.counts.sent }, { label: "Nog te gaan", value: shown.counts.queued + shown.counts.sending }, { label: "Mislukt", value: shown.counts.failed }, { label: "Overgeslagen", value: shown.counts.skipped }]} />
            </DetailSection>
            {details.problems.length > 0 && (
              <DetailSection title="Niet gekregen">
                <DetailList items={details.problems.map((item) => ({ label: item.email, value: item.note, wide: true }))} />
              </DetailSection>
            )}
          </>
        )}
      </ViewPanel>
      <FormPanel
        open={settings.open}
        onOpenChange={(open) => setSettings({ open })}
        title="Maximum per dag"
        description="Voor alle nieuwsbrieven samen"
        pending={pending}
        onSubmit={(data) =>
          startTransition(async () => {
            const result = await saveDailyMax(data.get("dailyMax"));
            setSettings({ open: !result.ok, result });
            if (result.ok) toast.success("Maximum opgeslagen");
          })
        }
      >
        <FormSection title="Verzenden">
          <TextField
            name="dailyMax"
            label="Nieuwsbrieven per 24 uur"
            type="number"
            min={1}
            required
            defaultValue={dailyMax}
            description="Zijn het er meer, dan gaat de rest later vanzelf. Vraag je mailprovider wat mag en blijf eronder, want zonder eigen verzendadres gebruiken wachtwoordmails hetzelfde postvak."
            error={settings.result?.ok === false ? settings.result.errors?.dailyMax : undefined}
            wide
          />
        </FormSection>
      </FormPanel>
      <ConfirmDialog
        open={stopping !== null}
        onOpenChange={(open) => !open && setStopping(null)}
        title="Verzending stoppen?"
        description="Wie de mail nog niet heeft, krijgt hem niet meer. Dit kun je niet terugdraaien. Wil je later verder, kies dan Pauzeren."
        confirmLabel="Stoppen"
        onConfirm={() => {
          if (!stopping) return;
          const { id } = stopping;
          setStopping(null);
          change(id, "stop", "De verzending is gestopt");
        }}
      />
    </Page>
  );
}
