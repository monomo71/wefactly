"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { TextField } from "@/components/template/form";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { authClient } from "@/lib/auth-client";

import { SecondStep } from "./second-step";

export function LoginForm({ redirectTo }: { redirectTo: string }) {
  const router = useRouter();
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);
  const [needsCode, setNeedsCode] = useState(false);

  async function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setError(undefined);
    setPending(true);
    const result = await authClient.signIn.email({
      email: String(data.get("email")).trim(),
      password: String(data.get("password")),
    });
    if (result.error) {
      setPending(false);
      setError(
        result.error.status === 429
          ? result.error.code === "TOO_MANY_ATTEMPTS"
            ? "Er is te vaak een verkeerd wachtwoord ingevuld. Probeer het over een kwartier opnieuw, of kies voor wachtwoord vergeten."
            : "Te veel pogingen. Wacht even en probeer het opnieuw."
          : result.error.status < 500 && result.error.status > 0
            ? "E-mailadres of wachtwoord klopt niet."
            : "Inloggen lukt nu niet. Probeer het later opnieuw.",
      );
      return;
    }
    if ("twoFactorRedirect" in result.data) {
      setPending(false);
      setNeedsCode(true);
      return;
    }
    enter();
  }

  function enter() {
    router.push(redirectTo);
    router.refresh();
  }

  if (needsCode) {
    return (
      <SecondStep
        onDone={enter}
        onExpired={() => {
          setNeedsCode(false);
          setError("Dat duurde te lang of ging te vaak mis. Log opnieuw in.");
        }}
      />
    );
  }

  return (
    <form method="post" onSubmit={submit} className="flex flex-col gap-6">
      <TextField name="email" label="E-mailadres" type="email" autoComplete="email" required />
      <TextField name="password" label="Wachtwoord" type="password" autoComplete="current-password" required />
      {error && <FieldError>{error}</FieldError>}
      <Button type="submit" disabled={pending}>{pending ? "Bezig..." : "Inloggen"}</Button>
      <Link href="/wachtwoord-vergeten" className="self-start text-sm underline underline-offset-4">Wachtwoord vergeten?</Link>
    </form>
  );
}
