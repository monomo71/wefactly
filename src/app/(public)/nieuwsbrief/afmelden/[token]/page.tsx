import type { Metadata } from "next";
import Link from "next/link";

import { AuthCard } from "@/components/template/auth-card";
import { getSubscription } from "@/lib/newsletter";
import { TEST_TOKEN } from "@/lib/newsletter-rules";

import { AnswerButton } from "../../answer-button";

export const metadata: Metadata = { title: "Nieuwsbrief", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function LeaveNewsletterPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (token === TEST_TOKEN) {
    return (
      <AuthCard title="Dit was een proefmail" description="In een echte nieuwsbrief meldt iemand zich hier met één klik af.">
        <Link href="/" className="text-sm underline underline-offset-4">Naar weFactly</Link>
      </AuthCard>
    );
  }
  const subscription = await getSubscription(token);
  if (subscription?.isActive) {
    return (
      <AuthCard title="Nieuwsbrief afmelden?" description={`Dan sturen we geen nieuwsbrief meer naar ${subscription.email}. Mails over je account en je facturen blijven komen.`}>
        <AnswerButton token={subscription.token} kind="leave" />
      </AuthCard>
    );
  }
  return (
    <AuthCard title={subscription ? "Je bent afgemeld" : "Deze link kennen we niet"} description={subscription ? `Je krijgt geen nieuwsbrief meer op ${subscription.email}.` : "Open de link nog eens vanuit de mail, of kopieer hem helemaal."}>
      <Link href="/" className="text-sm underline underline-offset-4">Naar weFactly</Link>
    </AuthCard>
  );
}
