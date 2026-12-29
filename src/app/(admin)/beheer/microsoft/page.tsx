import type { Metadata } from "next";

import { getPlatformSettings } from "@/lib/mail/account";
import { getMicrosoftApp, microsoftRedirectUri } from "@/lib/mail/microsoft";
import { requirePlatformAdmin } from "@/lib/session";

import { MicrosoftForm } from "./microsoft-form";

export const metadata: Metadata = { title: "Microsoft" };

export default async function MicrosoftPage() {
  await requirePlatformAdmin();
  const [settings, app] = await Promise.all([getPlatformSettings(), getMicrosoftApp()]);
  return <MicrosoftForm key={settings.updatedAt?.getTime()} clientId={settings.microsoftClientId} tenant={settings.microsoftTenant} hasSecret={app !== null} redirectUri={microsoftRedirectUri()} />;
}
