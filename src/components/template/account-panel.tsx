"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { FormSection, TextField } from "@/components/template/form";
import { FormPanel } from "@/components/template/form-panel";
import { ImageField } from "@/components/template/image-field";
import { saveAccount } from "@/lib/account-actions";
import { avatarUrl } from "@/lib/avatar";
import type { FormResult } from "@/lib/form-result";

type AccountPanelProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user: { name: string; email: string; avatarId: string | null };
};

/** Eigen account wijzigen. Geef bij elke keer openen een nieuwe `key` voor een schone start. */
export function AccountPanel({ open, onOpenChange, user }: AccountPanelProps) {
  const [result, setResult] = useState<FormResult>({ ok: true });
  const [pending, startTransition] = useTransition();
  const errors = result.ok ? {} : (result.errors ?? {});

  function save(data: FormData) {
    startTransition(async () => {
      const next = await saveAccount(data);
      setResult(next);
      if (!next.ok) return;
      toast.success(data.get("newPassword") ? "Account en wachtwoord bijgewerkt" : "Account bijgewerkt");
      onOpenChange(false);
    });
  }

  return (
    <FormPanel
      open={open}
      onOpenChange={onOpenChange}
      title="Mijn account"
      description={user.email}
      pending={pending}
      error={result.ok ? undefined : result.message}
      onSubmit={save}
    >
      <FormSection title="Profiel">
        <TextField name="name" label="Naam" required autoComplete="name" defaultValue={user.name} error={errors.name} />
        <ImageField
          name="avatar"
          label="Profielfoto"
          current={avatarUrl(user.avatarId)}
          error={errors.avatar}
          onChange={() => setResult((current) => (current.ok ? current : { ...current, errors: { ...current.errors, avatar: "" } }))}
        />
      </FormSection>
      <FormSection title="Wachtwoord wijzigen">
        <TextField
          name="currentPassword"
          label="Huidig wachtwoord"
          type="password"
          autoComplete="current-password"
          description="Laat leeg als je het wachtwoord niet wilt wijzigen."
          error={errors.currentPassword}
        />
        <div aria-hidden className="max-sm:hidden" />
        <TextField
          name="newPassword"
          label="Nieuw wachtwoord"
          type="password"
          autoComplete="new-password"
          description="Minimaal 10 tekens. Andere apparaten worden uitgelogd."
          error={errors.newPassword}
        />
        <TextField name="repeatPassword" label="Herhaal nieuw wachtwoord" type="password" autoComplete="new-password" error={errors.repeatPassword} />
      </FormSection>
    </FormPanel>
  );
}
