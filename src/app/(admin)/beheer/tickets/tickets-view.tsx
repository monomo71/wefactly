"use client";

import { useState, useTransition } from "react";
import { EyeIcon, LifeBuoyIcon } from "lucide-react";
import { toast } from "sonner";

import { Conversation } from "@/components/template/conversation";
import { type Column, DataTable } from "@/components/template/data-table";
import { EmptyState } from "@/components/template/empty-state";
import { FormSection, SelectField, SwitchField, TextareaField } from "@/components/template/form";
import { FormPanel } from "@/components/template/form-panel";
import { GroupFilter } from "@/components/template/group-filter";
import { ImageField } from "@/components/template/image-field";
import { Page } from "@/components/template/page";
import { StatTiles } from "@/components/template/stat-tiles";
import { StatusPill } from "@/components/template/status-pill";
import { DetailList } from "@/components/template/view-panel";
import { Button } from "@/components/ui/button";
import type { FormResult } from "@/lib/form-result";
import type { TicketDetails, TicketRow } from "@/lib/ticket-store";
import { isFinished, statusesOf, type TicketKind, ticketKinds, type TicketStatus, ticketStatuses } from "@/lib/tickets";

import { answerAsPlatform, loadTicket, visitFromTicket } from "./actions";

const columns: Column<TicketRow>[] = [
  { id: "number", header: "Nummer", cell: (row) => row.number, sortValue: (row) => row.number },
  { id: "subject", header: "Onderwerp", cell: (row) => <span className={row.isUnread ? "font-bold" : "font-medium"}>{row.subject}{row.isUnread && <span className="sr-only"> (ongelezen)</span>}</span>, sortValue: (row) => row.subject },
  { id: "organization", header: "Bedrijf", cell: (row) => row.organizationName, sortValue: (row) => row.organizationName },
  { id: "kind", header: "Soort", cell: (row) => <StatusPill tone={ticketKinds[row.kind].tone}>{ticketKinds[row.kind].label}</StatusPill>, sortValue: (row) => ticketKinds[row.kind].label },
  { id: "status", header: "Status", cell: (row) => <StatusPill tone={ticketStatuses[row.status].tone}>{ticketStatuses[row.status].label}</StatusPill>, sortValue: (row) => ticketStatuses[row.status].label },
  { id: "last", header: "Laatste bericht", cell: (row) => row.lastMessageLabel, sortValue: (row) => row.lastMessageAt },
];

const OPEN = "todo";
const kindOptions = Object.entries(ticketKinds).map(([id, { label }]) => ({ id, name: label }));
const statusOptions = [{ id: OPEN, name: "Niet afgerond" }, ...Object.entries(ticketStatuses).map(([id, { label }]) => ({ id, name: label }))];

/** Alle vragen, problemen en ideeën van bedrijven. */
export function TicketsView({ tickets, opened }: { tickets: TicketRow[]; opened: TicketDetails | null }) {
  const [kindFilter, setKindFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState(OPEN);
  const [open, setOpen] = useState(false);
  const [details, setDetails] = useState<TicketDetails | null>(null);
  const [kind, setKind] = useState<TicketKind>("question");
  const [status, setStatus] = useState<TicketStatus | "">("");
  const [formKey, setFormKey] = useState(0);
  const [result, setResult] = useState<FormResult>({ ok: true });
  const [pending, startTransition] = useTransition();
  // De mail over een nieuw bericht verwijst met ?bekijk= naar één ticket.
  const [shownId, setShownId] = useState<string>();
  if (opened && opened.id !== shownId) {
    setShownId(opened.id);
    setDetails(opened);
    setKind(opened.kind);
    setOpen(true);
  }
  const errors = result.ok ? {} : (result.errors ?? {});
  const rows = tickets.filter((row) => (!kindFilter || row.kind === kindFilter) && (!statusFilter || (statusFilter === OPEN ? !isFinished(row.status) : row.status === statusFilter)));

  function show(ticket: TicketDetails) {
    setResult({ ok: true });
    setDetails(ticket);
    setKind(ticket.kind);
    setStatus("");
    setFormKey((key) => key + 1);
  }

  function view(id: string) {
    startTransition(async () => {
      const next = await loadTicket(id);
      if (!next.ok) return void toast.error(next.message);
      show(next.ticket);
      setOpen(true);
    });
  }


  function answer(data: FormData) {
    if (!details) return;
    startTransition(async () => {
      const next = await answerAsPlatform(details.id, data);
      if (!next.ok) return setResult(next);
      show(next.ticket);
      toast.success("Opgeslagen");
    });
  }

  function visit() {
    if (!details) return;
    startTransition(async () => {
      const next = await visitFromTicket(details.id);
      if (!next.ok) toast.error(next.message);
    });
  }

  return (
    <Page title="Tickets" description="Vragen, problemen en ideeën van bedrijven">
      <StatTiles
        stats={[
          { label: "Ongelezen", value: tickets.filter((row) => row.isUnread).length },
          { label: "Wacht op jou", value: tickets.filter((row) => row.status === "new" || row.status === "open").length, hint: "Nieuw of in behandeling" },
          { label: "Wacht op klant", value: tickets.filter((row) => row.status === "waiting").length },
          { label: "Ideeën om te bekijken", value: tickets.filter((row) => row.status === "review").length },
        ]}
      />
      <DataTable
        rows={rows}
        columns={columns}
        getRowId={(row) => row.id}
        getRowLabel={(row) => row.subject}
        getSearchText={(row) => `${row.number} ${row.subject} ${row.organizationName} ${row.createdByName}`}
        searchPlaceholder="Zoek tickets"
        filters={
          <>
            <GroupFilter label="Status" allLabel="Alle statussen" groups={statusOptions} value={statusFilter} onValueChange={setStatusFilter} />
            <GroupFilter label="Soort" allLabel="Alle soorten" groups={kindOptions} value={kindFilter} onValueChange={setKindFilter} />
          </>
        }
        rowActions={[{ label: "Bekijken", icon: EyeIcon, onClick: (row) => view(row.id) }]}
        emptyState={<EmptyState icon={LifeBuoyIcon} title="Geen tickets" description="Bedrijven sturen een bericht via Hulp. Kijk bij Alle statussen voor wat is afgerond." />}
      />
      <FormPanel open={open} onOpenChange={setOpen} title={details?.subject ?? ""} description={details ? `Ticket ${details.number} van ${details.organizationName}` : ""} pending={pending} error={result.ok ? undefined : result.message} onSubmit={answer}>
        {details && (
          <>
            <FormSection title="Van wie">
              <div className="flex flex-col items-start gap-6 sm:col-span-2">
                <DetailList
                  items={[
                    { label: "Bedrijf", value: details.organizationName },
                    { label: "Gesteld door", value: details.createdByName },
                    { label: "E-mailadres", value: details.email, href: details.email ? `mailto:${details.email}` : undefined },
                    { label: "Status", value: ticketStatuses[details.status].label },
                    { label: "Gemaakt", value: details.createdLabel },
                  ]}
                />
                <Button type="button" size="sm" variant="outline" disabled={pending} onClick={visit}>Meekijken bij dit bedrijf</Button>
              </div>
            </FormSection>
            <FormSection title="Gesprek"><Conversation messages={details.messages} /></FormSection>
            <FormSection key={formKey} title="Antwoorden">
              <TextareaField name="body" label="Bericht" rows={6} description="De klant krijgt dit in weFactly en per mail." error={errors.body} />
              <ImageField name="image" label="Schermafbeelding" error={errors.image} />
              <SwitchField name="isInternal" label="Alleen een notitie" description="De klant ziet dit bericht niet en krijgt er geen mail over." />
              <SelectField
                name="status"
                label="Status"
                options={[{ value: "", label: "Vanzelf" }, ...statusesOf(kind).map((value) => ({ value, label: ticketStatuses[value].label }))]}
                value={status}
                onValueChange={(value) => setStatus(value as TicketStatus | "")}
                description={kind === "idea" ? "Bij Vanzelf blijft de status zoals die is." : "Bij Vanzelf wordt het na een antwoord Wacht op klant."}
                error={errors.status}
              />
              <SelectField
                name="kind"
                label="Soort"
                options={kindOptions.map(({ id, name }) => ({ value: id, label: name }))}
                value={kind}
                onValueChange={(value) => {
                  setKind(value as TicketKind);
                  setStatus("");
                }}
                error={errors.kind}
              />
            </FormSection>
          </>
        )}
      </FormPanel>
    </Page>
  );
}
