import type { Metadata } from "next";
import Link from "next/link";

import { AuthCard } from "@/components/template/auth-card";
import { getMailAccount } from "@/lib/mail/account";

import { ForgotForm } from "./forgot-form";

export const metadata: Metadata = { title: "Wachtwoord vergeten" };
// Of er mail is ingesteld, kan elk moment veranderen.
export const dynamic = "force-dynamic";

export default async function ForgotPasswordPage() {
  const canMail = (await getMailAccount(null)) !== null;
  return (
    <AuthCard
      title="Wachtwoord vergeten"
      description={canMail ? "Vul je e-mailadres in. Je krijgt een link om een nieuw wachtwoord in te stellen." : "weFactly kan nog geen e-mail versturen. Vraag de beheerder om hulp."}
      footer={<Link href="/inloggen">Terug naar inloggen</Link>}
    >
      {canMail && <ForgotForm />}
    </AuthCard>
  );
}
