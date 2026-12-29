"use client";

import { useId, useState, useTransition } from "react";
import { toast } from "sonner";

import { Page } from "@/components/template/page";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import type { FieldErrors, FormResult } from "@/lib/form-result";

type SettingsFormProps = {
  title: string;
  description: string;
  /** Medewerkers kunnen instellingen alleen bekijken. */
  canEdit: boolean;
  action: (values: Record<string, FormDataEntryValue>) => Promise<FormResult>;
  /** Extra knoppen naast Opslaan. */
  extraActions?: React.ReactNode;
  /** Zet op false als er op deze pagina nog niets op te slaan is. */
  canSave?: boolean;
  children: (errors: FieldErrors) => React.ReactNode;
};

/** Pagina met instellingen: velden, knop Opslaan rechtsboven en foutmeldingen. */
export function SettingsForm({ title, description, canEdit, action, extraActions, canSave = true, children }: SettingsFormProps) {
  const formId = useId();
  const [result, setResult] = useState<FormResult>({ ok: true });
  const [pending, startTransition] = useTransition();
  const message = result.ok ? undefined : result.message;

  return (
    <Page
      title={title}
      description={description}
      actions={
        canEdit && (
          <>
            {extraActions}
            {canSave && <Button type="submit" form={formId} size="sm" disabled={pending}>{pending ? "Bezig..." : "Opslaan"}</Button>}
          </>
        )
      }
    >
      <form
        id={formId}
        noValidate
        className="max-w-4xl"
        onSubmit={(event) => {
          event.preventDefault();
          const values = Object.fromEntries(new FormData(event.currentTarget));
          startTransition(async () => {
            const next = await action(values);
            setResult(next);
            if (next.ok) toast.success("Instellingen opgeslagen");
            else if (next.errors) toast.error("Controleer de gemarkeerde velden.");
          });
        }}
      >
        {!canEdit && <p className="mb-8 text-sm text-muted-foreground">Alleen een eigenaar of beheerder kan dit aanpassen.</p>}
        {message && <FieldError className="mb-8 border border-destructive p-4">{message}</FieldError>}
        <fieldset disabled={!canEdit} className="min-w-0">{children(result.ok ? {} : (result.errors ?? {}))}</fieldset>
      </form>
    </Page>
  );
}
