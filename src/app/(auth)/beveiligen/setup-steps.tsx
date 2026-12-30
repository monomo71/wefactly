"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";

import { TextField } from "@/components/template/form";
import { RecoveryCodes } from "@/components/template/recovery-codes";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { authClient } from "@/lib/auth-client";
import { cleanCode, twoFactorMessage } from "@/lib/two-factor-rules";

type Setup = { qr: string; key: string; codes: string[] };

/** Drie stappen: wachtwoord, app koppelen en herstelcodes bewaren. */
export function SetupSteps({ redirectTo }: { redirectTo: string }) {
  const router = useRouter();
  const [setup, setSetup] = useState<Setup | null>(null);
  const [isLinked, setIsLinked] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);

  async function begin(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = String(new FormData(event.currentTarget).get("password"));
    setError(undefined);
    setPending(true);
    const { data, error: failure } = await authClient.twoFactor.enable({ password });
    if (failure) setError(twoFactorMessage(failure));
    else if (data.method === "totp") {
      const key = new URL(data.totpURI).searchParams.get("secret") ?? "";
      setSetup({ qr: await QRCode.toDataURL(data.totpURI, { margin: 2, width: 400 }), key: key.replace(/(.{4})(?=.)/g, "$1 "), codes: data.backupCodes });
    }
    setPending(false);
  }

  async function link(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = cleanCode(new FormData(event.currentTarget).get("code"));
    setError(undefined);
    setPending(true);
    const { error: failure } = await authClient.twoFactor.verifyTotp({ code });
    setPending(false);
    if (failure) setError(twoFactorMessage(failure));
    else setIsLinked(true);
  }

  async function signOut() {
    await authClient.signOut();
    router.push("/inloggen");
    router.refresh();
  }

  if (setup && isLinked) {
    return (
      <div className="flex flex-col gap-6">
        <p className="type-label">Stap 3 van 3: bewaar je herstelcodes</p>
        <RecoveryCodes
          codes={setup.codes}
          doneLabel="Ik heb ze bewaard"
          onDone={() => {
            router.push(redirectTo);
            router.refresh();
          }}
        />
      </div>
    );
  }

  if (setup) {
    return (
      <form method="post" noValidate onSubmit={link} className="flex flex-col gap-6">
        <p className="type-label">Stap 2 van 3: koppel je app</p>
        <p className="text-sm">Open je authenticator-app, kies voor toevoegen en scan deze code.</p>
        {/* eslint-disable-next-line @next/next/no-img-element -- deze afbeelding wordt in de browser gemaakt */}
        <img src={setup.qr} alt="QR-code voor je authenticator-app" className="size-52 self-center border" />
        <div className="flex flex-col gap-1 text-sm">
          <p className="text-muted-foreground">Lukt scannen niet, of gebruik je weFactly op je telefoon? Vul dan deze sleutel in je app in:</p>
          <p className="font-medium wrap-anywhere">{setup.key}</p>
        </div>
        <TextField name="code" label="Code uit je app" inputMode="numeric" autoComplete="one-time-code" maxLength={7} required description="De 6 cijfers die je app nu toont." />
        {error && <FieldError>{error}</FieldError>}
        <Button type="submit" disabled={pending}>{pending ? "Bezig..." : "Koppelen"}</Button>
      </form>
    );
  }

  return (
    <form method="post" onSubmit={begin} className="flex flex-col gap-6">
      <p className="type-label">Stap 1 van 3: begin</p>
      <p className="text-sm">Je hebt een gratis authenticator-app nodig, bijvoorbeeld Google Authenticator, Microsoft Authenticator of 2FAS. De app Wachtwoorden op een iPhone of Mac kan het ook.</p>
      <TextField name="password" label="Je wachtwoord" type="password" autoComplete="current-password" required />
      {error && <FieldError>{error}</FieldError>}
      <Button type="submit" disabled={pending}>{pending ? "Bezig..." : "Verder"}</Button>
      <Button type="button" variant="outline" onClick={signOut}>Uitloggen</Button>
    </form>
  );
}
