"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { PaperclipIcon } from "lucide-react";
import { toast } from "sonner";

import { FormSection, SwitchField, TextareaField, TextField } from "@/components/template/form";
import { FormPanel } from "@/components/template/form-panel";
import { formatDate } from "@/lib/dates";
import type { MailPurpose } from "@/lib/mail/documents";
import type { DocumentKind } from "@/lib/mail/log";

import { getMailDraft, type MailDraft, sendDocument, type SendResult } from "./actions";

/** Regel onder de status in een overzicht. */
export function MailedOn({ date }: { date: string | null }) {
  return date && <span className="text-xs text-muted-foreground">Gemaild {formatDate(date)}</span>;
}

/** Paneel om een offerte of factuur te mailen. Zet `panel` op de pagina en roep `open` aan. */
export function useSendPanel(kind: DocumentKind, canMail: boolean) {
  const router = useRouter();
  const [state, setState] = useState<{ open: boolean; key: number; id: string; purpose?: MailPurpose; draft: MailDraft | null }>({ open: false, key: 0, id: "", draft: null });
  const [loading, startLoading] = useTransition();

  /** Geeft een melding en false als e-mail nog niet is ingesteld. */
  function checkSetup() {
    if (!canMail) {
      toast.error("Stel eerst in waarmee je e-mail verstuurt.", {
        duration: 10_000,
        action: { label: "Instellen", onClick: () => router.push("/instellingen/e-mail") },
      });
    }
    return canMail;
  }

  function open(id: string, purpose?: MailPurpose) {
    if (loading || !checkSetup()) return;
    startLoading(async () => {
      const result = await getMailDraft(kind, id, purpose);
      if (result.ok) {
        setState((current) => ({ open: true, key: current.key + 1, id, purpose, draft: result.draft }));
        return;
      }
      toast.error(result.message, { duration: 10_000 });
    });
  }

  const panel = state.draft && (
    <SendPanel
      key={`mail-${state.key}`}
      kind={kind}
      id={state.id}
      purpose={state.purpose}
      draft={state.draft}
      open={state.open}
      onOpenChange={(isOpen) => setState((current) => ({ ...current, open: isOpen }))}
    />
  );
  return { open, checkSetup, panel };
}

type SendPanelProps = { kind: DocumentKind; id: string; purpose?: MailPurpose; draft: MailDraft; open: boolean; onOpenChange: (open: boolean) => void };

function SendPanel({ kind, id, purpose, draft, open, onOpenChange }: SendPanelProps) {
  const [result, setResult] = useState<SendResult>({ ok: true, rejected: [] });
  const [pending, startTransition] = useTransition();
  const errors = result.ok ? {} : (result.errors ?? {});

  function send(data: FormData) {
    if (pending) return;
    const values = Object.fromEntries(data);
    startTransition(async () => {
      const next = await sendDocument(kind, id, values, purpose);
      setResult(next);
      if (!next.ok) return;
      if (next.rejected.length > 0) toast.warning(`Niet aangekomen bij ${next.rejected.join(", ")}. De andere mails zijn verstuurd.`, { duration: 15_000 });
      else toast.success(`${draft.title} is gemaild`);
      onOpenChange(false);
    });
  }

  return (
    <FormPanel
      open={open}
      onOpenChange={onOpenChange}
      title={`${draft.title} mailen`}
      description={`Van ${draft.from}`}
      submitLabel="Versturen"
      pending={pending}
      error={result.ok ? undefined : result.message}
      onSubmit={send}
    >
      <FormSection title="Bericht">
        <TextField name="to" label="Aan" required wide inputMode="email" defaultValue={draft.to} description="Meer adressen? Zet er een komma tussen." error={errors.to} />
        <TextField name="subject" label="Onderwerp" required wide defaultValue={draft.subject} error={errors.subject} />
        <TextareaField name="message" label="Bericht" required rows={14} defaultValue={draft.message} error={errors.message} />
        {draft.canPayOnline && <SwitchField name="payOnline" label="Betaalknop en QR-code" description="Komt onder je bericht te staan, met een link naar de betaalpagina." defaultChecked />}
        <p className="flex items-center gap-2 text-sm sm:col-span-2">
          <PaperclipIcon aria-hidden className="size-4 shrink-0" />
          Bijlage: {draft.attachment}
        </p>
      </FormSection>
      {draft.earlier.length > 0 && (
        <FormSection title="Eerder gemaild">
          <ul className="flex flex-col gap-2 text-sm sm:col-span-2">
            {draft.earlier.map((mail) => <li key={mail.id}>{formatDate(mail.sentOn)} aan {mail.recipients}</li>)}
          </ul>
        </FormSection>
      )}
    </FormPanel>
  );
}
