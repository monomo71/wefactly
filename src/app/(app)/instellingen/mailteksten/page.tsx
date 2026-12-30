import type { Metadata } from "next";

import { MailTemplates } from "@/components/template/mail-templates";
import { getMailSender, getMailStyle, getTemplates } from "@/lib/mail/template-store";
import { canManageOrganization } from "@/lib/roles";
import { requireOrganization } from "@/lib/session";

import { saveStyle, saveText } from "./actions";

export const metadata: Metadata = { title: "Mailteksten" };

export default async function MailTemplatesPage() {
  const { organization } = await requireOrganization();
  const [templates, style, { name, logoId, footer }] = await Promise.all([getTemplates(organization.id), getMailStyle(organization.id), getMailSender(organization.id)]);
  return (
    <MailTemplates
      description="Teksten en kleuren van je e-mails"
      templates={templates}
      style={style}
      sender={{ name, logoUrl: logoId && `/api/logo/${logoId}`, footer }}
      canEdit={canManageOrganization(organization.role)}
      actions={{ saveTemplate: saveText, saveStyle }}
    />
  );
}
