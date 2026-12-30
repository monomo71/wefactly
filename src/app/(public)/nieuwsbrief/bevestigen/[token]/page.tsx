import type { Metadata } from "next";
import Link from "next/link";

import { AuthCard } from "@/components/template/auth-card";
import { getSubscription } from "@/lib/newsletter";

import { AnswerButton } from "../../answer-button";

export const metadata: Metadata = { title: "Nieuwsbrief", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function ConfirmNewsletterPage({ params }: { params: Promise<{ token: string }> }) {
  const subscription = await getSubscription((await params).token);
  if (subscription?.isActive) {
    return (
      <AuthCard title="Je bent aangemeld" description={`De nieuwsbrief komt voortaan naar ${subscription.email}.`} footer={<>Toch niet? <Link href={`/nieuwsbrief/afmelden/${subscription.token}`}>Meld je af</Link></>}>
        <Link href="/" className="text-sm underline underline-offset-4">Naar weFactly</Link>
      </AuthCard>
    );
  }
  if (!subscription?.canConfirm) {
    return (
      <AuthCard title="Deze link werkt niet meer" description="Een link om te bevestigen werkt 7 dagen. Meld je opnieuw aan, dan krijg je een nieuwe.">
        <Link href="/" className="text-sm underline underline-offset-4">Naar weFactly</Link>
      </AuthCard>
    );
  }
  return (
    <AuthCard title="Nieuwsbrief ontvangen?" description={`We sturen nieuws, tips en aanbiedingen naar ${subscription.email}. Afmelden kan altijd.`}>
      <AnswerButton token={subscription.token} kind="confirm" />
    </AuthCard>
  );
}
