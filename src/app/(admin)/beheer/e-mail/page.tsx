import type { Metadata } from "next";

import { FormSection, SwitchField } from "@/components/template/form";
import { MailSettings } from "@/components/template/mail-settings";
import { getMailAccount, getPlatformSettings, toMailAccountView } from "@/lib/mail/account";
import { findMissingDomain } from "@/lib/mail/domain";
import { getMicrosoftApp } from "@/lib/mail/microsoft";
import { requirePlatformAdmin } from "@/lib/session";

import { connectPlatformMicrosoft, removePlatformMail, savePlatformMail, testPlatformMail } from "./actions";

export const metadata: Metadata = { title: "E-mail" };

export default async function PlatformMailPage({ searchParams }: { searchParams: Promise<{ microsoft?: string | string[] }> }) {
  const { user } = await requirePlatformAdmin();
  const [account, settings, microsoftApp, { microsoft }] = await Promise.all([getMailAccount(null), getPlatformSettings(), getMicrosoftApp(), searchParams]);
  const missingDomain = await findMissingDomain(account?.fromEmail);
  return (
    <MailSettings
      key={account?.updatedAt.getTime()}
      description="Mail van weFactly zelf: wachtwoord vergeten, bevestigen en uitnodigen"
      account={toMailAccountView(account)}
      missingDomain={missingDomain}
      canEdit
      defaultName="weFactly"
      testAddress={user.email}
      microsoftReady={microsoftApp !== null}
      microsoftResult={typeof microsoft === "string" ? microsoft : undefined}
      actions={{ save: savePlatformMail, test: testPlatformMail, remove: removePlatformMail, connect: connectPlatformMicrosoft }}
    >
      <FormSection title="Nieuwe gebruikers">
        <SwitchField
          name="requireVerification"
          label="E-mailadres bevestigen"
          description="Gebruikers kunnen pas verder als ze op de link in hun mail hebben geklikt. Dit geldt ook voor bestaande gebruikers die dat nog niet deden, behalve voor beheerders van weFactly."
          defaultChecked={settings.requireVerification}
        />
      </FormSection>
    </MailSettings>
  );
}
