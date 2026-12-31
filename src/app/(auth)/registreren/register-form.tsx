"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";

import { TextField } from "@/components/template/form";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { authClient } from "@/lib/auth-client";
import { personName } from "@/lib/person-name";

const schema = z.object({
  name: personName,
  email: z.string().trim().pipe(z.email("Vul een geldig e-mailadres in.")),
  password: z.string().min(10, "Gebruik minimaal 10 tekens.").max(128, "Gebruik maximaal 128 tekens."),
});

type Errors = Partial<Record<keyof z.infer<typeof schema> | "form", string>>;

export function RegisterForm({ redirectTo, email, children }: { redirectTo: string; /** Van de uitnodiging. */ email?: string; /** Kleine tekst boven de knop. */ children?: React.ReactNode }) {
  const router = useRouter();
  const [errors, setErrors] = useState<Errors>({});
  const [pending, setPending] = useState(false);

  async function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = schema.safeParse(Object.fromEntries(new FormData(event.currentTarget)));
    if (!parsed.success) {
      const fields = z.flattenError(parsed.error).fieldErrors;
      setErrors({ name: fields.name?.[0], email: fields.email?.[0], password: fields.password?.[0] });
      return;
    }
    setErrors({});
    setPending(true);
    const { error } = await authClient.signUp.email({ ...parsed.data, callbackURL: redirectTo });
    if (error) {
      setPending(false);
      setErrors(
        error.code?.startsWith("USER_ALREADY_EXISTS")
          ? { email: "Er bestaat al een account met dit e-mailadres." }
          : error.code === "REGISTRATION_CLOSED"
            ? { form: "Registreren kan nu alleen met een uitnodiging. Gebruik het e-mailadres waarop je die kreeg." }
            : { form: error.status === 429 ? "Dat ging te snel. Wacht even en probeer het opnieuw." : "Registreren lukt nu niet. Probeer het later opnieuw." },
      );
      return;
    }
    router.push(redirectTo);
    router.refresh();
  }

  return (
    <form method="post" noValidate onSubmit={submit} className="flex flex-col gap-6">
      <TextField name="name" label="Je naam" autoComplete="name" required error={errors.name} />
      <TextField name="email" label="E-mailadres" type="email" autoComplete="email" required defaultValue={email} error={errors.email} />
      <TextField name="password" label="Wachtwoord" type="password" autoComplete="new-password" required description="Minimaal 10 tekens." error={errors.password} />
      {children}
      {errors.form && <FieldError>{errors.form}</FieldError>}
      <Button type="submit" disabled={pending}>{pending ? "Bezig..." : "Account maken"}</Button>
    </form>
  );
}
