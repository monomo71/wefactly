import { SettingsShell } from "@/components/template/settings-shell";
import { isNewsletterOpen } from "@/lib/newsletter";
import { getPlanSettings } from "@/lib/plans";

export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
  const [plans, hasNewsletter] = await Promise.all([getPlanSettings(), isNewsletterOpen()]);
  return <SettingsShell available={[...(plans.isEnabled ? (["plans"] as const) : []), ...(hasNewsletter ? (["newsletter"] as const) : [])]}>{children}</SettingsShell>;
}
