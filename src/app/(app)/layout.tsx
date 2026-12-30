import { AppShell } from "@/components/template/app-shell";
import { requireOrganization } from "@/lib/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, organization, organizations } = await requireOrganization();

  return (
    <AppShell
      area="app"
      account={{
        area: "app",
        user: { name: user.name, email: user.email, avatarId: user.avatarId ?? null, isPlatformAdmin: user.role === "admin" },
        organizations: organizations.map(({ id, name }) => ({ id, name })),
        currentOrganizationId: organization.id,
      }}
    >
      {children}
    </AppShell>
  );
}
