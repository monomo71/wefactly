import { SettingsShell } from "@/components/template/settings-shell";
import { getPlanSettings } from "@/lib/plans";

export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
  const { isEnabled } = await getPlanSettings();
  return <SettingsShell hasPlans={isEnabled}>{children}</SettingsShell>;
}
