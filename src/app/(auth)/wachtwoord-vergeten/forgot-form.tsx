"use client";

import { useState } from "react";
import { z } from "zod";

import { TextField } from "@/components/template/form";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";

export function ForgotForm() {
  const [error, setError] = useState<string>();
  const [sentTo, setSentTo] = useState<string>();
  const [pending, setPending] = useState(false);

  async function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = z.email().safeParse(String(new FormData(event.currentTarget).get("email")).trim());
    if (!email.success) return setError("Vul een geldig e-mailadres in.");
    setError(undefined);
    setPending(true);
    const result = await authClient.requestPasswordReset({ email: email.data, redirectTo: "/wachtwoord-herstellen" });
    setPending(false);
    if (result.error) return setError(result.error.status === 429 ? result.error.code === "TOO_MANY_ATTEMPTS" ? "Je hebt dit al een paar keer aangevraagd. Kijk in je inbox of probeer het over een uur opnieuw." : "Te veel pogingen. Wacht een minuut en probeer het opnieuw." : "Dat lukt nu niet. Probeer het later opnieuw.");
    setSentTo(email.data);
  }

  // Bewust hetzelfde bericht als het account niet bestaat.
  if (sentTo) return <p role="status" className="text-sm">Is er een account met {sentTo}, dan staat de mail binnen een paar minuten in de inbox. Kijk ook bij ongewenste mail.</p>;

  return (
    <form method="post" noValidate onSubmit={submit} className="flex flex-col gap-6">
      <TextField name="email" label="E-mailadres" type="email" autoComplete="email" required error={error} />
      <Button type="submit" disabled={pending}>{pending ? "Bezig..." : "Link sturen"}</Button>
    </form>
  );
}
