import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { AuthCard } from "@/components/template/auth-card";
import { getSession } from "@/lib/session";

import { afterLoginPath, readInvitationId, withInvitation, type AuthSearchParams } from "../after-login";
import { RegisterForm } from "./register-form";

export const metadata: Metadata = { title: "Registreren" };

export default async function Page({ searchParams }: { searchParams: AuthSearchParams }) {
  const invitationId = await readInvitationId(searchParams);
  if (await getSession()) redirect(afterLoginPath(invitationId));

  return (
    <AuthCard
      title="Registreren"
      description="Maak een account aan."
      footer={<>Heb je al een account? <Link href={withInvitation("/inloggen", invitationId)}>Inloggen</Link></>}
    >
      <RegisterForm redirectTo={afterLoginPath(invitationId)} />
    </AuthCard>
  );
}
