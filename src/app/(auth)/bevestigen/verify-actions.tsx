"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";

export function VerifyActions({ email, next }: { email: string; next: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function resend() {
    setPending(true);
    const { error } = await authClient.sendVerificationEmail({ email, callbackURL: next });
    setPending(false);
    if (!error) toast.success("De mail is opnieuw verstuurd");
    else if (error.code === "EMAIL_ALREADY_VERIFIED") router.refresh();
    else toast.error(error.status === 429 ? (error.code === "TOO_MANY_ATTEMPTS" ? "Je hebt dit al een paar keer gedaan. Probeer het over een uur opnieuw." : "Wacht een minuut en probeer het opnieuw.") : "Dat lukt nu niet. Probeer het later opnieuw.");
  }

  async function signOut() {
    await authClient.signOut();
    router.push("/inloggen");
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-3">
      <Button disabled={pending} onClick={resend}>{pending ? "Bezig..." : "Mail opnieuw sturen"}</Button>
      <Button variant="outline" onClick={signOut}>Uitloggen</Button>
    </div>
  );
}
