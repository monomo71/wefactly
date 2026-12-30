"use client";

import { useState, useTransition } from "react";
import { EyeIcon, LifeBuoyIcon, PlusIcon } from "lucide-react";
import { toast } from "sonner";

import { Conversation } from "@/components/template/conversation";
import { type Column, DataTable } from "@/components/template/data-table";
import { EmptyState } from "@/components/template/empty-state";
import { FormSection, SelectField, TextareaField, TextField } from "@/components/template/form";
import { FormPanel } from "@/components/template/form-panel";
import { ImageField } from "@/components/template/image-field";
import { Page } from "@/components/template/page";
import { StatusPill } from "@/components/template/status-pill";
import { Button } from "@/components/ui/button";
import type { FormResult } from "@/lib/form-result";
import type { TicketDetails, TicketRow } from "@/lib/ticket-store";
import { customerStatusLabel, isFinished, type TicketKind, ticketKinds, ticketStatuses } from "@/lib/tickets";

import { answerTicket, openTicket, submitTicket } from "./actions";

const hints: Record<TicketKind, string> = {
  question: "Bijvoorbeeld over hoe iets werkt, of over je pakket.",
  problem: "Schrijf erbij wat je deed en wat je zag. Een schermafbeelding helpt.",
  idea: "Schrijf erbij waar je het voor wilt gebruiken.",
};

const columns: Column<TicketRow>[] = [
  { id: "number", header: "Nummer", cell: (row) => row.number, sortValue: (row) => row.number },
  { id: "subject", header: "Onderwerp", cell: (row) => <span className={row.isUnread ? "font-bold" : "font-medium"}>{row.subject}{row.isUnread && <span className="sr-only"> (nieuw bericht)</span>}</span>, sortValue: (row) => row.subject },
  { id: "kind", header: "Soort", cell: (row) => <StatusPill tone={ticketKinds[row.kind].tone}>{ticketKinds[row.kind].label}</StatusPill>, sortValue: (row) => ticketKinds[row.kind].label },
  { id: "status", header: "Status", cell: (row) => <StatusPill tone={ticketStatuses[row.status].tone}>{customerStatusLabel(row.status)}</StatusPill>, sortValue: (row) => customerStatusLabel(row.status) },
  { id: "last", header: "Laatste bericht", cell: (row) => row.lastMessageLabel, sortValue: (row) => row.lastMessageAt },
];

/** Vragen, problemen en ideeën van het eigen bedrijf. */
export function HelpView({ tickets, opened }: { tickets: TicketRow[]; opened: TicketDetails | null }) {
  const [creating, setCreating] = useState({ open: false, key: 0 });
  const [kind, setKind] = useState<TicketKind>("question");
  const [viewing, setViewing] = useState(false);
  const [details, setDetails] = useState<TicketDetails | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [result, setResult] = useState<FormResult>({ ok: true });
  const [pending, startTransition] = useTransition();
  // Een melding of mail verwijst met ?bekijk= naar één ticket.
  const [shownId, setShownId] = useState<string>();
  if (opened && opened.id !== shownId) {
    setShownId(opened.id);
    setDetails(opened);
    setViewing(true);
  }
  const errors = result.ok ? {} : (result.errors ?? {});
  const message = result.ok ? undefined : result.message;

  function view(id: string) {
    startTransition(async () => {
      const next = await openTicket(id);
      if (!next.ok) return void toast.error(next.message);
      setResult({ ok: true });
      setDetails(next.ticket);
      setFormKey((key) => key + 1);
      setViewing(true);
    });
  }


  function create(data: FormData) {
    startTransition(async () => {
      const next = await submitTicket(data);
      setResult(next.ok ? { ok: true } : next);
      if (!next.ok) return;
      toast.success("Verstuurd. Je krijgt een mail als er antwoord is.");
      setCreating((current) => ({ ...current, open: false }));
    });
  }

  function answer(data: FormData, isSolved: boolean) {
    if (!details) return;
    startTransition(async () => {
      const next = await answerTicket(details.id, data, isSolved);
      setResult(next.ok ? { ok: true } : next);
      if (!next.ok) return;
      setDetails(next.ticket);
      setFormKey((key) => key + 1);
      toast.success(isSolved ? "Fijn, je vraag is afgesloten" : "Bericht verstuurd");
      if (isSolved) setViewing(false);
    });
  }

  const start = () => {
    setResult({ ok: true });
    setKind("question");
    setCreating(({ key }) => ({ open: true, key: key + 1 }));
  };
  const canSolve = details !== null && details.kind !== "idea" && !isFinished(details.status);

  return (
    <Page title="Hulp" description="Stel een vraag, meld een probleem of deel een idee" actions={<Button size="sm" onClick={start}><PlusIcon />Nieuw bericht</Button>}>
      <DataTable
        rows={tickets}
        columns={columns}
        getRowId={(row) => row.id}
        getRowLabel={(row) => row.subject}
        getSearchText={(row) => `${row.number} ${row.subject} ${ticketKinds[row.kind].label} ${customerStatusLabel(row.status)}`}
        searchPlaceholder="Zoek berichten"
        rowActions={[{ label: "Bekijken", icon: EyeIcon, onClick: (row) => view(row.id) }]}
        emptyState={<EmptyState icon={LifeBuoyIcon} title="Nog geen berichten" description="Heb je een vraag of een idee? Laat het ons weten." action={<Button size="sm" onClick={start}>Nieuw bericht</Button>} />}
      />
      <FormPanel key={`nieuw-${creating.key}`} open={creating.open} onOpenChange={(open) => setCreating((current) => ({ ...current, open }))} title="Nieuw bericht" description="Aan de beheerder van weFactly" submitLabel="Versturen" pending={pending} error={message} onSubmit={create}>
        <FormSection title="Je bericht">
          <SelectField name="kind" label="Waar gaat het over" required options={Object.entries(ticketKinds).map(([value, { label }]) => ({ value, label }))} value={kind} onValueChange={(value) => setKind(value as TicketKind)} description={hints[kind]} error={errors.kind} />
          <TextField name="subject" label="Onderwerp" required maxLength={150} error={errors.subject} />
          <TextareaField name="body" label="Bericht" required rows={8} description="Zet hier geen wachtwoorden in." error={errors.body} />
          <ImageField name="image" label="Schermafbeelding" error={errors.image} />
        </FormSection>
      </FormPanel>
      <FormPanel
        open={viewing}
        onOpenChange={setViewing}
        title={details?.subject ?? ""}
        description={details ? `Nummer ${details.number}, ${customerStatusLabel(details.status).toLowerCase()}` : ""}
        submitLabel="Versturen"
        extraSubmitLabel={canSolve ? "Mijn vraag is opgelost" : undefined}
        extraIsSecondary
        pending={pending}
        error={message}
        onSubmit={answer}
      >
        {details && (
          <>
            <FormSection title="Gesprek"><Conversation messages={details.messages} /></FormSection>
            <FormSection key={formKey} title="Reageren">
              <TextareaField name="body" label="Je bericht" rows={5} description={isFinished(details.status) && details.kind !== "idea" ? "Deze vraag is afgesloten. Als je iets stuurt, gaat hij weer open." : undefined} error={errors.body} />
              <ImageField name="image" label="Schermafbeelding" error={errors.image} />
            </FormSection>
          </>
        )}
      </FormPanel>
    </Page>
  );
}
