"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { FormSection, SelectField, TextField } from "@/components/template/form";
import { FormPanel } from "@/components/template/form-panel";
import { RecoveryCodes } from "@/components/template/recovery-codes";
import { ViewPanel } from "@/components/template/view-panel";
import { authClient } from "@/lib/auth-client";
import { twoFactorMessage } from "@/lib/two-factor-rules";

type SecurityPanelProps = { open: boolean; onOpenChange: (open: boolean) => void; email: string };
type Choice = "codes" | "app";

const TITLE = "Inloggen in twee stappen";
const explanations: Record<Choice, string> = {
  codes: "Je oude herstelcodes werken daarna niet meer.",
  app: "Je oude app en herstelcodes werken daarna niet meer. Je koppelt meteen een nieuwe.",
};

/** Een nieuwe telefoon koppelen of nieuwe herstelcodes maken. Uitzetten kan niet. Geef bij elke keer openen een nieuwe `key`. */
export function SecurityPanel({ open, onOpenChange, email }: SecurityPanelProps) {
  const router = useRouter();
  const [choice, setChoice] = useState<Choice>("codes");
  const [codes, setCodes] = useState<string[] | null>(null);
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);

  async function submit(data: FormData) {
    const password = String(data.get("password"));
    setError(undefined);
    setPending(true);
    if (choice === "app") {
      const result = await authClient.twoFactor.disable({ password });
      if (!result.error) return router.push("/beveiligen");
      setError(twoFactorMessage(result.error));
    } else {
      const result = await authClient.twoFactor.generateBackupCodes({ password });
      if (result.error) setError(twoFactorMessage(result.error));
      else setCodes(result.data.backupCodes);
    }
    setPending(false);
  }

  if (codes) {
    return (
      <ViewPanel open={open} onOpenChange={onOpenChange} title={TITLE} description="Nieuwe herstelcodes">
        <div className="max-w-md">
          <RecoveryCodes codes={codes} doneLabel="Ik heb ze bewaard" onDone={() => onOpenChange(false)} />
        </div>
      </ViewPanel>
    );
  }

  return (
    <FormPanel open={open} onOpenChange={onOpenChange} title={TITLE} description={email} submitLabel="Verder" pending={pending} error={error} onSubmit={submit}>
      <FormSection title="Wijzigen">
        <SelectField
          name="choice"
          label="Wat wil je doen?"
          value={choice}
          onValueChange={(value) => setChoice(value as Choice)}
          options={[{ value: "codes", label: "Nieuwe herstelcodes maken" }, { value: "app", label: "Een nieuwe telefoon of app koppelen" }]}
          description={explanations[choice]}
          wide
        />
        <TextField name="password" label="Je wachtwoord" type="password" autoComplete="current-password" required />
      </FormSection>
    </FormPanel>
  );
}
