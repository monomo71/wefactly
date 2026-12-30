import type { Metadata } from "next";

import { MailSettings } from "@/components/template/mail-settings";
import { getMailAccount, toMailAccountView } from "@/lib/mail/account";
import { findMissingDomain } from "@/lib/mail/domain";
import { getMicrosoftApp } from "@/lib/mail/microsoft";
import { canManageOrganization } from "@/lib/roles";
import { requireOrganization } from "@/lib/session";
import { getSettings } from "@/lib/settings";

import { connectMicrosoft, removeMail, saveMail, testMail } from "./actions";

export const metadata: Metadata = { title: "E-mail" };

export default async function MailSettingsPage({ searchParams }: { searchParams: Promise<{ microsoft?: string | string[] }> }) {
  const { user, organization } = await requireOrganization();
  const [account, settings, microsoftApp, { microsoft }] = await Promise.all([
    getMailAccount(organization.id),
    getSettings(organization),
    getMicrosoftApp(),
    searchParams,
  ]);
  const missingDomain = await findMissingDomain(account?.fromEmail);
  return (
    <MailSettings
      key={account?.updatedAt.getTime()}
      description="Waarmee je offertes en facturen verstuurt"
      account={toMailAccountView(account)}
      missingDomain={missingDomain}
      canEdit={canManageOrganization(organization.role)}
      defaultName={settings.companyName}
      testAddress={user.email}
      microsoftReady={microsoftApp !== null}
      microsoftResult={typeof microsoft === "string" ? microsoft : undefined}
      actions={{ save: saveMail, test: testMail, remove: removeMail, connect: connectMicrosoft }}
    />
  );
}
