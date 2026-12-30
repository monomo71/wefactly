"use client";

import { useState } from "react";

import { SwitchField, TextField } from "@/components/template/form";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { authClient } from "@/lib/auth-client";
import { cleanCode, twoFactorMessage } from "@/lib/two-factor-rules";

type SecondStepProps = {
  onDone: () => void;
  /** De tijd is om of er is te vaak een verkeerde code ingevuld. */
  onExpired: () => void;
};

/** Na het wachtwoord: de code uit de app, of een herstelcode. */
export function SecondStep({ onDone, onExpired }: SecondStepProps) {
  const [usesRecovery, setUsesRecovery] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);

  async function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const code = cleanCode(data.get("code"));
    setError(undefined);
    setPending(true);
    const result = usesRecovery ? await authClient.twoFactor.verifyBackupCode({ code }) : await authClient.twoFactor.verifyTotp({ code, trustDevice: data.has("trustDevice") });
    if (!result.error) return onDone();
    setPending(false);
    if (["INVALID_TWO_FACTOR_COOKIE", "TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE"].includes(result.error.code ?? "")) return onExpired();
    setError(twoFactorMessage(result.error));
  }

  return (
    <form key={usesRecovery ? "herstel" : "app"} method="post" noValidate onSubmit={submit} className="flex flex-col gap-6">
      {usesRecovery ? (
        <TextField name="code" label="Herstelcode" autoComplete="off" autoCapitalize="none" spellCheck={false} autoFocus required description="Een van de codes die je bij het instellen hebt bewaard. Elke code werkt één keer." />
      ) : (
        <>
          <TextField name="code" label="Code uit je app" inputMode="numeric" autoComplete="one-time-code" maxLength={7} autoFocus required description="Open je authenticator-app en neem de 6 cijfers bij weFactly over." />
          <SwitchField name="trustDevice" label="30 dagen niet vragen" description="Alleen op een apparaat dat van jou is." />
        </>
      )}
      {error && <FieldError>{error}</FieldError>}
      <Button type="submit" disabled={pending}>{pending ? "Bezig..." : "Verder"}</Button>
      <button
        type="button"
        className="self-start text-sm underline underline-offset-4"
        onClick={() => {
          setUsesRecovery(!usesRecovery);
          setError(undefined);
        }}
      >
        {usesRecovery ? "Toch de code uit mijn app gebruiken" : "Telefoon niet bij de hand?"}
      </button>
      {usesRecovery && <p className="text-sm text-muted-foreground">Ook geen herstelcodes meer? Neem contact op met de beheerder van weFactly. Die controleert wie je bent en laat je opnieuw beginnen.</p>}
    </form>
  );
}
