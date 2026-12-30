import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AuthCard } from "@/components/template/auth-card";
import { getSession } from "@/lib/session";

import { afterLoginPath, readInvitationId, type AuthSearchParams } from "../after-login";
import { SetupSteps } from "./setup-steps";

export const metadata: Metadata = { title: "Inloggen in twee stappen" };

export default async function SecurePage({ searchParams }: { searchParams: AuthSearchParams }) {
  const session = await getSession();
  const next = afterLoginPath(await readInvitationId(searchParams));
  if (!session) redirect("/inloggen");
  if (session.user.twoFactorEnabled) redirect(next);

  return (
    <AuthCard title="Beveilig je account" description="Bij weFactly log je in met je wachtwoord en een code op je telefoon. Zo kan niemand bij je administratie, ook niet als je wachtwoord uitlekt.">
      <SetupSteps redirectTo={next} />
    </AuthCard>
  );
}
