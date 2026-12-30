import { AppShell } from "@/components/template/app-shell";
import { Notice } from "@/components/template/notice";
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
      {organization.restriction && (
        <div className="page-gutter pt-6">
          <Notice title="Je bedrijf is gepauzeerd. Je kunt alles bekijken, maar niets wijzigen of versturen.">{organization.restriction.reason}</Notice>
        </div>
      )}
      {children}
    </AppShell>
  );
}
