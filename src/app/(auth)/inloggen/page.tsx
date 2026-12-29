import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { AuthCard } from "@/components/template/auth-card";
import { getSession } from "@/lib/session";

import { afterLoginPath, readInvitationId, withInvitation, type AuthSearchParams } from "../after-login";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Inloggen" };

export default async function Page({ searchParams }: { searchParams: AuthSearchParams }) {
  const invitationId = await readInvitationId(searchParams);
  if (await getSession()) redirect(afterLoginPath(invitationId));

  return (
    <AuthCard
      title="Inloggen"
      description="Welkom terug."
      footer={<>Nog geen account? <Link href={withInvitation("/registreren", invitationId)}>Registreren</Link></>}
    >
      <LoginForm redirectTo={afterLoginPath(invitationId)} />
    </AuthCard>
  );
}
