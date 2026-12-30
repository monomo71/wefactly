import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AuthCard } from "@/components/template/auth-card";
import { getSession, mustVerify } from "@/lib/session";

import { VerifyActions } from "./verify-actions";

export const metadata: Metadata = { title: "E-mailadres bevestigen" };

export default async function VerifyPage() {
  const session = await getSession();
  if (!session) redirect("/inloggen");
  if (!(await mustVerify(session.user))) redirect("/dashboard");

  return (
    <AuthCard title="Bevestig je e-mailadres" description={`Klik op de link in de mail aan ${session.user.email}. Niets ontvangen? Kijk ook bij ongewenste mail.`}>
      <VerifyActions email={session.user.email} />
    </AuthCard>
  );
}
