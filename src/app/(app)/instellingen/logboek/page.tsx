import type { Metadata } from "next";

import { getMailLog } from "@/lib/mail/log";
import { requireOrganization } from "@/lib/session";

import { LogView } from "./log-view";

export const metadata: Metadata = { title: "Logboek" };

export default async function LogPage() {
  const { organization } = await requireOrganization();
  return <LogView rows={await getMailLog(organization.id)} />;
}
