import type { Metadata } from "next";

import { appUrl } from "@/lib/mail/account";
import { getMonitorChecks } from "@/lib/monitoring";
import { requirePlatformAdmin } from "@/lib/session";

import { MonitoringView } from "./monitoring-view";

export const metadata: Metadata = { title: "Bewaking" };

export default async function MonitoringPage() {
  await requirePlatformAdmin();
  return <MonitoringView checks={await getMonitorChecks()} siteUrl={appUrl()} />;
}
