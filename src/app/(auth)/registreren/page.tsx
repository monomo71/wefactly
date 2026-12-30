import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { AuthCard } from "@/components/template/auth-card";
import { NewsletterForm } from "@/components/site/newsletter-form";
import { isNewsletterOpen } from "@/lib/newsletter";
import { getInvitedEmail, isRegistrationOpen } from "@/lib/registration";
import { getSession } from "@/lib/session";

import { afterLoginPath, readInvitationId, withInvitation, type AuthSearchParams } from "../after-login";
import { RegisterForm } from "./register-form";

export const metadata: Metadata = { title: "Registreren" };

export default async function Page({ searchParams }: { searchParams: AuthSearchParams }) {
  const invitationId = await readInvitationId(searchParams);
  if (await getSession()) redirect(afterLoginPath(invitationId));

  const [isOpen, invitedEmail] = await Promise.all([isRegistrationOpen(), getInvitedEmail(invitationId)]);
  if (!isOpen && !invitedEmail) {
    const canSubscribe = await isNewsletterOpen();
    return (
      <AuthCard
        title="Registreren kan binnenkort"
        description={canSubscribe ? "We zijn bijna zover. Meld je aan voor de nieuwsbrief, dan hoor je het als eerste." : "We zijn bijna zover. Kom binnenkort nog eens terug."}
        footer={<>Heb je al een account? <Link href="/inloggen">Inloggen</Link></>}
      >
        {canSubscribe && <NewsletterForm />}
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Registreren"
      description="Maak een account aan."
      footer={<>Heb je al een account? <Link href={withInvitation("/inloggen", invitationId)}>Inloggen</Link></>}
    >
      <RegisterForm email={invitedEmail ?? undefined} redirectTo={afterLoginPath(invitationId)} />
    </AuthCard>
  );
}
