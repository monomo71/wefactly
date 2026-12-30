import { AppShell } from "@/components/template/app-shell";
import { Notice } from "@/components/template/notice";
import { VisitorNotice, VisitWatch } from "@/components/template/visit-notice";
import { formatTime } from "@/lib/dates";
import { getSession, requireOrganization } from "@/lib/session";
import { getOpenVisit } from "@/lib/visits";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { user: actor, organization, organizations } = await requireOrganization();
  const [session, openVisit] = await Promise.all([getSession(), getOpenVisit(organization.id)]);
  // Tijdens een bezoek heeft de beheerder bij het bedrijf een andere naam, maar in het eigen menu niet.
  const user = session?.user ?? actor;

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
      <VisitWatch current={openVisit?.id ?? null} />
      {organization.visit && (
        <div className="page-gutter pt-6">
          <VisitorNotice organizationName={organization.name} canEdit={organization.restriction === null} untilLabel={formatTime(organization.visit.expiresAt)} />
        </div>
      )}
      {!organization.visit && openVisit && (
        <div className="page-gutter pt-6">
          <Notice tone="neutral" title="Een beheerder van weFactly is ingelogd bij je bedrijf">
            {`${openVisit.reason}\nSinds ${formatTime(openVisit.startedAt)}. De beheerder kan ${openVisit.canEdit ? "ook iets wijzigen" : "alleen bekijken"}.`}
          </Notice>
        </div>
      )}
      {organization.restriction && organization.restriction.kind !== "viewing" && (
        <div className="page-gutter pt-6">
          <Notice title="Je bedrijf is gepauzeerd. Je kunt alles bekijken, maar niets wijzigen of versturen.">{organization.restriction.reason}</Notice>
        </div>
      )}
      {children}
    </AppShell>
  );
}
