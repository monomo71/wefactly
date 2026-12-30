import type { Metadata } from "next";

import { MailTemplates } from "@/components/template/mail-templates";
import { getMailSender, getMailStyle, getTemplates, platformLogo } from "@/lib/mail/template-store";
import { requirePlatformAdmin } from "@/lib/session";

import { savePlatformStyle, savePlatformText } from "./actions";

export const metadata: Metadata = { title: "Mailteksten" };

export default async function PlatformMailTemplatesPage() {
  await requirePlatformAdmin();
  const [templates, style, { name, footer }] = await Promise.all([getTemplates(null), getMailStyle(null), getMailSender(null)]);
  return (
    <MailTemplates
      description="Mails van weFactly zelf aan gebruikers"
      templates={templates}
      style={style}
      sender={{ name, logoUrl: platformLogo.url, footer }}
      canEdit
      actions={{ saveTemplate: savePlatformText, saveStyle: savePlatformStyle }}
    />
  );
}
