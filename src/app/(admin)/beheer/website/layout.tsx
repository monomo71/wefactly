import { WebsiteShell } from "@/components/template/settings-shell";
import { requirePlatformAdmin } from "@/lib/session";

export default async function WebsiteLayout({ children }: { children: React.ReactNode }) {
  await requirePlatformAdmin();
  return <WebsiteShell>{children}</WebsiteShell>;
}
