import type { Metadata } from "next";
import { and, asc, eq, gt } from "drizzle-orm";

import { db } from "@/db";
import { invitation, member, user as userTable } from "@/db/schema";
import { getMailAccount } from "@/lib/mail/account";
import { canManageOrganization } from "@/lib/roles";
import { requireOrganization } from "@/lib/session";

import { UsersView } from "./users-view";

export const metadata: Metadata = { title: "Gebruikers" };

export default async function UsersPage() {
  const { user, organization } = await requireOrganization();
  const canManage = canManageOrganization(organization.role);

  const [members, invitations, platformMail] = await Promise.all([
    db
      .select({ id: member.id, userId: member.userId, name: userTable.name, email: userTable.email, avatarId: userTable.avatarId, role: member.role })
      .from(member)
      .innerJoin(userTable, eq(member.userId, userTable.id))
      .where(eq(member.organizationId, organization.id))
      .orderBy(asc(member.createdAt)),
    // Het id van een uitnodiging is de geheime link, dus alleen beheerders krijgen die te zien.
    canManage
      ? db
          .select({ id: invitation.id, email: invitation.email, role: invitation.role, expiresAt: invitation.expiresAt })
          .from(invitation)
          .where(
            and(
              eq(invitation.organizationId, organization.id),
              eq(invitation.status, "pending"),
              gt(invitation.expiresAt, new Date()),
            ),
          )
          .orderBy(asc(invitation.createdAt))
      : [],
    getMailAccount(null),
  ]);

  return (
    <UsersView
      members={members}
      invitations={invitations.map((item) => ({
        ...item,
        role: item.role ?? "member",
        expiresAt: item.expiresAt.toLocaleDateString("nl-NL", { dateStyle: "long", timeZone: "Europe/Amsterdam" }),
      }))}
      currentUserId={user.id}
      currentRole={organization.role}
      canMail={platformMail !== null}
    />
  );
}
