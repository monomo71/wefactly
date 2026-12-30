"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/template/confirm-dialog";
import { FormSection, SelectField, TextField } from "@/components/template/form";
import { FormPanel } from "@/components/template/form-panel";
import { Notice } from "@/components/template/notice";
import { formatDate } from "@/lib/dates";
import type { FormResult } from "@/lib/form-result";
import { type Audience, audienceLabels } from "@/lib/newsletter-rules";

import { sendNewsletter } from "../verzendingen/actions";

type SendPanelProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  newsletter: { id: string; subject: string; lastSent: string };
  audiences: Record<Audience, number>;
  today: string;
  isLimited: boolean;
};

const people = (total: number) => `${total} ${total === 1 ? "persoon" : "personen"}`;

/** Kiezen wie de nieuwsbrief krijgt en wanneer. Pas na bevestigen gaat er iets weg. */
export function SendPanel({ open, onOpenChange, newsletter, audiences, today, isLimited }: SendPanelProps) {
  const router = useRouter();
  const [when, setWhen] = useState("now");
  const [result, setResult] = useState<FormResult>();
  const [ready, setReady] = useState<{ values: Record<string, FormDataEntryValue>; total: number } | null>(null);
  const [pending, startTransition] = useTransition();
  const errors = result?.ok === false ? (result.errors ?? {}) : {};

  function submit(values: Record<string, FormDataEntryValue>, isConfirmed: boolean) {
    startTransition(async () => {
      const next = await sendNewsletter(newsletter.id, values, isConfirmed);
      setResult(next);
      if (!next.ok) return;
      if (!isConfirmed) return setReady({ values, total: next.total ?? 0 });
      toast.success(values.when === "later" ? "De nieuwsbrief is ingepland" : "De nieuwsbrief wordt verstuurd");
      onOpenChange(false);
      router.push("/beheer/website/verzendingen");
    });
  }

  const moment = ready?.values.when === "later" ? `op ${formatDate(String(ready.values.date), "long")} om ${ready.values.time}` : "nu";
  return (
    <>
      <FormPanel
        open={open}
        onOpenChange={onOpenChange}
        title={newsletter.subject}
        description="Nieuwsbrief versturen"
        submitLabel="Verder"
        pending={pending}
        error={result?.ok === false ? result.message : undefined}
        onSubmit={(data) => submit(Object.fromEntries(data), false)}
      >
        {(isLimited || newsletter.lastSent) && (
          <div className="mb-10 flex flex-col gap-4">
            {newsletter.lastSent && <Notice title="Deze nieuwsbrief is al eens verstuurd">{`De laatste keer was ${newsletter.lastSent}. Wie hem toen kreeg, krijgt hem nog een keer.`}</Notice>}
            {isLimited && <Notice tone="neutral" title="Alleen naar jezelf">weFactly draait nu op je eigen computer. De nieuwsbrief gaat alleen naar beheerders die zich hebben aangemeld.</Notice>}
          </div>
        )}
        <FormSection title="Ontvangers">
          <SelectField name="audience" label="Aan wie" defaultValue="all" options={Object.entries(audienceLabels).map(([value, label]) => ({ value, label: `${label} (${audiences[value as Audience]})` }))} error={errors.audience} wide />
        </FormSection>
        <FormSection title="Moment">
          <SelectField name="when" label="Wanneer" value={when} onValueChange={setWhen} options={[{ value: "now", label: "Meteen" }, { value: "later", label: "Op een later moment" }]} wide />
          {when === "later" && (
            <>
              <TextField name="date" label="Datum" type="date" min={today} required error={errors.date} />
              <TextField name="time" label="Tijd" type="time" defaultValue="09:00" required error={errors.time} />
            </>
          )}
        </FormSection>
      </FormPanel>
      <ConfirmDialog
        open={ready !== null}
        onOpenChange={(isOpen) => !isOpen && setReady(null)}
        title={`Versturen naar ${people(ready?.total ?? 0)}?`}
        description={`${newsletter.subject} gaat ${moment} weg.${ready?.values.when === "later" ? " Wie zich tot dan aanmeldt, krijgt hem ook." : " Wat al weg is, kun je niet terughalen."}`}
        confirmLabel={ready?.values.when === "later" ? "Inplannen" : "Versturen"}
        destructive={false}
        onConfirm={() => {
          if (!ready) return;
          const { values } = ready;
          setReady(null);
          submit(values, true);
        }}
      />
    </>
  );
}
