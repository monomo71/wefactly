import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AuthCard } from "@/components/template/auth-card";
import { getSession, mustVerify } from "@/lib/session";

import { afterLoginPath, readInvitationId, type AuthSearchParams } from "../after-login";
import { VerifyActions } from "./verify-actions";

export const metadata: Metadata = { title: "E-mailadres bevestigen" };

export default async function VerifyPage({ searchParams }: { searchParams: AuthSearchParams }) {
  const session = await getSession();
  const next = afterLoginPath(await readInvitationId(searchParams));
  if (!session) redirect("/inloggen");
  if (!(await mustVerify(session.user))) redirect(next);

  return (
    <AuthCard title="Bevestig je e-mailadres" description={`Klik op de link in de mail aan ${session.user.email}. Niets ontvangen? Kijk ook bij ongewenste mail.`}>
      <VerifyActions email={session.user.email} next={next} />
    </AuthCard>
  );
}
