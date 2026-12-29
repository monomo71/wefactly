import type { Metadata } from "next";
import Link from "next/link";

import { AuthCard } from "@/components/template/auth-card";
import { Button } from "@/components/ui/button";

import { ResetForm } from "./reset-form";

// Het adres bevat een geheime code en mag niet naar andere websites lekken.
export const metadata: Metadata = { title: "Nieuw wachtwoord", referrer: "no-referrer" };

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string | string[] }> }) {
  const { token } = await searchParams;
  if (typeof token !== "string" || !token) {
    return (
      <AuthCard title="Link ongeldig" description="Deze link is verlopen of al gebruikt. Vraag een nieuwe aan.">
        <Button nativeButton={false} render={<Link href="/wachtwoord-vergeten" />}>Nieuwe link aanvragen</Button>
      </AuthCard>
    );
  }
  return (
    <AuthCard title="Nieuw wachtwoord" description="Je wordt daarna op al je apparaten uitgelogd." footer={<Link href="/inloggen">Terug naar inloggen</Link>}>
      <ResetForm token={token} />
    </AuthCard>
  );
}
