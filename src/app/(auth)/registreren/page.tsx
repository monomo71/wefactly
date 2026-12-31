import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { AuthCard } from "@/components/template/auth-card";
import { NewsletterForm } from "@/components/site/newsletter-form";
import { isNewsletterOpen } from "@/lib/newsletter";
import { getInvitedEmail, isRegistrationOpen } from "@/lib/registration";
import { getSession } from "@/lib/session";
import { getPublishedPage } from "@/lib/website/store";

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

  const [terms, privacy] = await Promise.all([getPublishedPage("voorwaarden"), getPublishedPage("privacy")]);
  return (
    <AuthCard
      title="Registreren"
      description="Maak een account aan."
      footer={<>Heb je al een account? <Link href={withInvitation("/inloggen", invitationId)}>Inloggen</Link></>}
    >
      <RegisterForm email={invitedEmail ?? undefined} redirectTo={afterLoginPath(invitationId)}>
        {terms && (
          <p className="text-sm text-muted-foreground [&_a]:text-foreground [&_a]:underline [&_a]:underline-offset-4">
            Als je een account maakt, ga je akkoord met de <a href="/voorwaarden" target="_blank">algemene voorwaarden</a>.
            {privacy && <> In de <a href="/privacy" target="_blank">privacyverklaring</a> lees je hoe we met je gegevens omgaan.</>}
          </p>
        )}
      </RegisterForm>
    </AuthCard>
  );
}
