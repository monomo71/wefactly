import type { Metadata } from "next";

import { MailSettings } from "@/components/template/mail-settings";
import { getMailAccount, NEWSLETTER, toMailAccountView } from "@/lib/mail/account";
import { findMissingDomain } from "@/lib/mail/domain";
import { getMicrosoftApp } from "@/lib/mail/microsoft";
import { requirePlatformAdmin } from "@/lib/session";

import { connectSender, removeSender, saveSender, testSender } from "./actions";

export const metadata: Metadata = { title: "Verzendadres" };

export default async function SenderPage({ searchParams }: { searchParams: Promise<{ microsoft?: string | string[] }> }) {
  const { user } = await requirePlatformAdmin();
  const [account, microsoftApp, { microsoft }] = await Promise.all([getMailAccount(NEWSLETTER), getMicrosoftApp(), searchParams]);
  const missingDomain = await findMissingDomain(account?.fromEmail);
  return (
    <MailSettings
      key={account?.updatedAt.getTime()}
      title="Verzendadres"
      description="Een eigen postvak of verzendpartij voor nieuwsbrieven"
      isNewsletter
      account={toMailAccountView(account)}
      missingDomain={missingDomain}
      canEdit
      defaultName="weFactly"
      testAddress={user.email}
      microsoftReady={microsoftApp !== null}
      microsoftResult={typeof microsoft === "string" ? microsoft : undefined}
      actions={{ save: saveSender, test: testSender, remove: removeSender, connect: connectSender }}
    />
  );
}
