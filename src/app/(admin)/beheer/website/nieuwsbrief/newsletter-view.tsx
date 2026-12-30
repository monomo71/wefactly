"use client";

import { useState, useTransition } from "react";
import { EyeIcon, MailIcon, Trash2Icon, UserMinusIcon } from "lucide-react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/template/confirm-dialog";
import { type Column, DataTable } from "@/components/template/data-table";
import { EmptyState } from "@/components/template/empty-state";
import { Notice } from "@/components/template/notice";
import { Page } from "@/components/template/page";
import { StatusPill } from "@/components/template/status-pill";
import { DetailList, DetailSection, ViewPanel } from "@/components/template/view-panel";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/lib/action-result";
import type { SubscriberRow } from "@/lib/newsletter";

import { deleteSubscriber, loadEvents, toggleNewsletter, unsubscribeSubscriber } from "../newsletter-actions";

const statuses = {
  active: { label: "Aangemeld", tone: "green" },
  pending: { label: "Nog niet bevestigd", tone: "amber" },
  unsubscribed: { label: "Afgemeld", tone: "neutral" },
} as const;
const events = { requested: "Aanmelding gestart", confirmed: "Aangemeld", unsubscribed: "Afgemeld" };

const columns: Column<SubscriberRow>[] = [
  { id: "email", header: "E-mailadres", cell: (row) => <span className="font-medium">{row.email}</span>, sortValue: (row) => row.email },
  { id: "status", header: "Status", cell: (row) => <StatusPill tone={statuses[row.status].tone}>{statuses[row.status].label}</StatusPill>, sortValue: (row) => statuses[row.status].label },
  { id: "since", header: "Sinds", cell: (row) => row.sinceLabel, sortValue: (row) => row.since },
];

type Event = Awaited<ReturnType<typeof loadEvents>>[number];

/** Wie de nieuwsbrief krijgt, met het bewijs van toestemming. */
export function NewsletterView({ isEnabled, subscribers }: { isEnabled: boolean; subscribers: SubscriberRow[] }) {
  const [history, setHistory] = useState<{ open: boolean; row?: SubscriberRow; events: Event[] }>({ open: false, events: [] });
  const [confirm, setConfirm] = useState<{ row: SubscriberRow; kind: "leave" | "delete" } | null>(null);
  const [pending, startTransition] = useTransition();
  const active = subscribers.filter((row) => row.status === "active").length;

  function run(action: () => Promise<ActionResult>, done: string) {
    startTransition(async () => {
      const result = await action();
      if (result.ok) toast.success(done);
      else toast.error(result.message);
    });
  }

  return (
    <Page
      title="Nieuwsbrief"
      description="Wie zich heeft aangemeld"
      actions={<Button size="sm" variant="outline" disabled={pending} onClick={() => run(() => toggleNewsletter(!isEnabled), isEnabled ? "Aanmelden staat uit" : "Aanmelden staat aan")}>{isEnabled ? "Aanmelden uitzetten" : "Aanmelden aanzetten"}</Button>}
    >
      <Notice tone="neutral" title={isEnabled ? `${active} ${active === 1 ? "persoon krijgt" : "personen krijgen"} de nieuwsbrief` : "Aanmelden staat uit"}>
        {isEnabled ? "Bezoekers melden zich aan onderaan de website, klanten bij Instellingen. Versturen kan zodra de mailings klaar zijn." : "Zet je het aan, dan staat het aanmeldveld onderaan de website en bij Instellingen van elke klant."}
      </Notice>
      <DataTable
        rows={subscribers}
        columns={columns}
        getRowId={(row) => row.id}
        getRowLabel={(row) => row.email}
        getSearchText={(row) => `${row.email} ${statuses[row.status].label}`}
        searchPlaceholder="Zoek e-mailadres"
        rowActions={[
          { label: "Bekijken", icon: EyeIcon, onClick: (row) => startTransition(async () => setHistory({ open: true, row, events: await loadEvents(row.id) })) },
          { label: "Afmelden", icon: UserMinusIcon, isVisible: (row) => row.status === "active", onClick: (row) => setConfirm({ row, kind: "leave" }) },
          { label: "Verwijderen", icon: Trash2Icon, onClick: (row) => setConfirm({ row, kind: "delete" }) },
        ]}
        emptyState={<EmptyState icon={MailIcon} title="Nog geen aanmeldingen" description="Ze verschijnen hier zodra iemand zich aanmeldt." />}
      />
      <ViewPanel open={history.open} onOpenChange={(open) => setHistory((current) => ({ ...current, open }))} title="Toestemming" description={history.row?.email ?? ""}>
        {history.events.map((event) => (
          <DetailSection key={event.id} title={events[event.kind]}>
            <DetailList items={[{ label: "Wanneer", value: event.label }, { label: "Waar", value: event.source }, ...(event.consentText ? [{ label: "Tekst erbij", value: event.consentText, wide: true }] : [])]} />
          </DetailSection>
        ))}
      </ViewPanel>
      <ConfirmDialog
        open={confirm !== null}
        onOpenChange={(open) => !open && setConfirm(null)}
        title={confirm?.kind === "delete" ? "Adres verwijderen?" : "Adres afmelden?"}
        description={confirm?.kind === "delete" ? `${confirm.row.email} verdwijnt, met het bewijs van toestemming. Doe dit alleen als iemand erom vraagt.` : `${confirm?.row.email ?? ""} krijgt geen nieuwsbrief meer. Opnieuw aanmelden kan diegene alleen zelf.`}
        confirmLabel={confirm?.kind === "delete" ? "Verwijderen" : "Afmelden"}
        destructive={confirm?.kind === "delete"}
        onConfirm={() => {
          if (!confirm) return;
          const { row, kind } = confirm;
          setConfirm(null);
          run(() => (kind === "delete" ? deleteSubscriber(row.id) : unsubscribeSubscriber(row.id)), kind === "delete" ? "Adres verwijderd" : "Adres afgemeld");
        }}
      />
    </Page>
  );
}
