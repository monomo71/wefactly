"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { TextField } from "@/components/template/form";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";

export function ResetForm({ token }: { token: string }) {
  const router = useRouter();
  const [errors, setErrors] = useState<{ password?: string; repeat?: string }>({});
  const [pending, setPending] = useState(false);

  async function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const password = String(data.get("password"));
    if (password.length < 10) return setErrors({ password: "Gebruik minimaal 10 tekens." });
    if (password.length > 128) return setErrors({ password: "Gebruik maximaal 128 tekens." });
    if (password !== data.get("repeat")) return setErrors({ repeat: "De wachtwoorden zijn niet gelijk." });
    setErrors({});
    setPending(true);
    const { error } = await authClient.resetPassword({ newPassword: password, token });
    if (error) {
      setPending(false);
      return setErrors({ password: error.code === "INVALID_TOKEN" ? "Deze link is verlopen of al gebruikt. Vraag een nieuwe aan." : "Dat lukt nu niet. Probeer het later opnieuw." });
    }
    toast.success("Je wachtwoord is gewijzigd. Log opnieuw in.");
    router.push("/inloggen");
    router.refresh();
  }

  return (
    <form method="post" noValidate onSubmit={submit} className="flex flex-col gap-6">
      <TextField name="password" label="Nieuw wachtwoord" type="password" autoComplete="new-password" required description="Minimaal 10 tekens." error={errors.password} />
      <TextField name="repeat" label="Herhaal het wachtwoord" type="password" autoComplete="new-password" required error={errors.repeat} />
      <Button type="submit" disabled={pending}>{pending ? "Bezig..." : "Wachtwoord opslaan"}</Button>
    </form>
  );
}
