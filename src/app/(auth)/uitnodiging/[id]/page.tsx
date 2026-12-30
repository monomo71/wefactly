import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { and, eq, gt } from "drizzle-orm";

import { AuthCard } from "@/components/template/auth-card";
import { Button } from "@/components/ui/button";
import { db } from "@/db";
import { invitation, organization } from "@/db/schema";
import { roleLabel } from "@/lib/roles";
import { getSession, mustVerify } from "@/lib/session";

import { withInvitation } from "../../after-login";
import { AcceptButton } from "./accept-button";

export const metadata: Metadata = { title: "Uitnodiging" };

export default async function InvitationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getSession();
  const [invite] = await db
    .select({ email: invitation.email, role: invitation.role, organizationName: organization.name })
    .from(invitation)
    .innerJoin(organization, eq(invitation.organizationId, organization.id))
    .where(and(eq(invitation.id, id), eq(invitation.status, "pending"), gt(invitation.expiresAt, new Date())))
    .limit(1);

  if (!invite) {
    return (
      <AuthCard title="Uitnodiging ongeldig" description="Deze link is verlopen of al gebruikt. Vraag om een nieuwe uitnodiging.">
        <Button variant="outline" nativeButton={false} render={<Link href="/dashboard" />}>Naar weFactly</Button>
      </AuthCard>
    );
  }

  const description = `Je bent uitgenodigd voor ${invite.organizationName} als ${roleLabel(invite.role ?? "member").toLowerCase()}.`;

  if (!session) {
    return (
      <AuthCard title="Uitnodiging" description={`${description} Ga verder met ${invite.email}.`}>
        <div className="flex flex-col gap-3">
          <Button nativeButton={false} render={<Link href={withInvitation("/registreren", id)} />}>Account maken</Button>
          <Button variant="outline" nativeButton={false} render={<Link href={withInvitation("/inloggen", id)} />}>Inloggen</Button>
        </div>
      </AuthCard>
    );
  }

  if (await mustVerify(session.user)) redirect(withInvitation("/bevestigen", id));
  if (!session.user.twoFactorEnabled) redirect(withInvitation("/beveiligen", id));

  const isRecipient = session.user.email.toLowerCase() === invite.email.toLowerCase();
  return (
    <AuthCard
      title="Uitnodiging"
      description={isRecipient ? description : `Deze uitnodiging is voor ${invite.email}, maar je bent ingelogd als ${session.user.email}.`}
    >
      {isRecipient ? (
        <AcceptButton invitationId={id} />
      ) : (
        <Button variant="outline" nativeButton={false} render={<Link href="/dashboard" />}>Naar weFactly</Button>
      )}
    </AuthCard>
  );
}
