import { AppShell } from "@/components/template/app-shell";
import { requirePlatformAdmin } from "@/lib/session";
import { countUnreadTickets } from "@/lib/ticket-store";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user } = await requirePlatformAdmin();

  return (
    <AppShell
      area="admin"
      counts={{ "/beheer/tickets": await countUnreadTickets() }}
      account={{
        area: "admin",
        user: { name: user.name, email: user.email, avatarId: user.avatarId ?? null, isPlatformAdmin: true },
        organizations: [],
      }}
    >
      {children}
    </AppShell>
  );
}
