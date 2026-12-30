"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { and, count, eq, gt, like } from "drizzle-orm";
import { APIError } from "better-auth/api";
import { z } from "zod";

import { db } from "@/db";
import { invitation, member, user as userTable, verification } from "@/db/schema";
import { refused } from "@/lib/access";
import { type ActionResult, runAuthAction } from "@/lib/action-result";
import { auth } from "@/lib/auth";
import { getMailAccount } from "@/lib/mail/account";
import { MailError } from "@/lib/mail/mail-error";
import { sendInvitationMail } from "@/lib/mail/platform";
import { canManageOrganization } from "@/lib/roles";
import { requireOrganization } from "@/lib/session";

// better-auth controleert bij elke actie de rechten van de ingelogde gebruiker binnen deze organisatie.

/** Een beheerder van weFactly die meekijkt blijft van de gebruikers af. */
const ownUsers = { ok: false as const, message: "Gebruikers beheert het bedrijf zelf." };

const roleSchema = z.enum(["owner", "admin", "member"]);

async function run(action: (organizationId: string, requestHeaders: Headers) => Promise<unknown>): Promise<ActionResult> {
  const { organization } = await requireOrganization();
  if (organization.visit) return ownUsers;
  if (organization.restriction) return refused(organization.restriction);
  const requestHeaders = await headers();
  const result = await runAuthAction(() => action(organization.id, requestHeaders));
  revalidatePath("/instellingen/gebruikers");
  return result;
}

export type InviteResult = ActionResult & { invitationId?: string; mailed?: boolean; mailError?: string };

export async function inviteUser(input: { email: string; role: string }): Promise<InviteResult> {
  const parsed = z.object({ email: z.string().trim().pipe(z.email()), role: roleSchema }).safeParse(input);
  if (!parsed.success) return { ok: false, message: "Vul een geldig e-mailadres in." };

  let invitationId: string | undefined;
  const result = await run(async (organizationId, requestHeaders) => {
    const invitation = await auth.api.createInvitation({ headers: requestHeaders, body: { ...parsed.data, organizationId } });
    invitationId = invitation.id;
  });
  if (!result.ok || !invitationId || !(await getMailAccount(null))) return { ...result, invitationId };
  // De uitnodiging bestaat al. Lukt mailen niet, dan kan de link nog steeds worden doorgestuurd.
  const mail = await mailInvitation(invitationId);
  return { ...result, invitationId, mailed: mail.ok, mailError: mail.ok ? undefined : mail.message };
}

/** Mailt een openstaande uitnodiging, ook nog een keer. */
export async function mailInvitation(invitationId: string): Promise<ActionResult> {
  const { organization, user } = await requireOrganization();
  if (organization.visit) return ownUsers;
  if (organization.restriction) return refused(organization.restriction);
  if (!canManageOrganization(organization.role)) return { ok: false, message: "Je hebt hier geen rechten voor." };
  const [found] = await db
    .select({ id: invitation.id, email: invitation.email, role: invitation.role })
    .from(invitation)
    .where(and(eq(invitation.id, String(invitationId)), eq(invitation.organizationId, organization.id), eq(invitation.status, "pending"), gt(invitation.expiresAt, new Date())));
  if (!found) return { ok: false, message: "Deze uitnodiging is verlopen of al gebruikt." };
  if (found.role === "owner" && organization.role !== "owner") return { ok: false, message: "Je hebt hier geen rechten voor." };
  try {
    await sendInvitationMail(found, organization, user);
    return { ok: true };
  } catch (error) {
    if (!(error instanceof MailError)) throw error;
    return { ok: false, message: error.message };
  }
}

async function findUserId(organizationId: string, memberId: string) {
  const [found] = await db.select({ userId: member.userId }).from(member).where(and(eq(member.id, String(memberId)), eq(member.organizationId, organizationId)));
  return found?.userId;
}

/** Wie weggaat of minder mag, kan niet via een eigen openstaande uitnodiging terugkomen. */
async function withdrawInvitations(organizationId: string, inviterId: string | undefined, role: "admin" | "member") {
  if (!inviterId) return;
  await db
    .update(invitation)
    .set({ status: "canceled" })
    .where(and(eq(invitation.organizationId, organizationId), eq(invitation.inviterId, inviterId), eq(invitation.status, "pending"), role === "admin" ? eq(invitation.role, "owner") : undefined));
}

export async function cancelInvitation(invitationId: string): Promise<ActionResult> {
  return run(async (organizationId, requestHeaders) => {
    // Alleen van het bedrijf waarin je nu werkt, want alleen daarvan is gecontroleerd of er iets mag veranderen.
    const [found] = await db.select({ id: invitation.id }).from(invitation).where(and(eq(invitation.id, String(invitationId)), eq(invitation.organizationId, organizationId)));
    if (!found) throw new APIError("BAD_REQUEST", { code: "INVITATION_NOT_FOUND" });
    await auth.api.cancelInvitation({ headers: requestHeaders, body: { invitationId: found.id } });
  });
}

export async function changeRole(memberId: string, role: string): Promise<ActionResult> {
  const parsed = roleSchema.safeParse(role);
  if (!parsed.success) return { ok: false, message: "Kies een geldige rol." };
  return run(async (organizationId, requestHeaders) => {
    const userId = await findUserId(organizationId, memberId);
    await auth.api.updateMemberRole({ headers: requestHeaders, body: { memberId, role: parsed.data, organizationId } });
    if (parsed.data !== "owner") await withdrawInvitations(organizationId, userId, parsed.data);
  });
}

const MAX_OPEN_RESET_LINKS = 3;

/** Mailt een collega een link om zelf een nieuw wachtwoord te kiezen. Een beheerder krijgt het wachtwoord nooit te zien. */
export async function mailPasswordReset(memberId: string): Promise<ActionResult> {
  const { organization } = await requireOrganization();
  if (organization.visit) return ownUsers;
  if (organization.restriction) return refused(organization.restriction);
  if (!canManageOrganization(organization.role)) return { ok: false, message: "Je hebt hier geen rechten voor." };
  const [found] = await db
    .select({ userId: userTable.id, email: userTable.email, role: member.role })
    .from(member)
    .innerJoin(userTable, eq(userTable.id, member.userId))
    .where(and(eq(member.id, String(memberId)), eq(member.organizationId, organization.id)));
  if (!found) return { ok: false, message: "Deze gebruiker hoort niet meer bij de organisatie." };
  if (found.role === "owner" && organization.role !== "owner") return { ok: false, message: "Je hebt hier geen rechten voor." };
  if (!(await getMailAccount(null))) return { ok: false, message: "weFactly kan nog geen e-mail versturen. De beheerder van weFactly stelt dat in bij Beheer > E-mail." };

  const [{ total }] = await db
    .select({ total: count() })
    .from(verification)
    .where(and(eq(verification.value, found.userId), like(verification.identifier, "reset-password:%"), gt(verification.expiresAt, new Date())));
  if (total >= MAX_OPEN_RESET_LINKS) return { ok: false, message: "Er zijn het afgelopen uur al meerdere mails gestuurd. Laat je collega ook bij ongewenste mail kijken." };
  return runAuthAction(() => auth.api.requestPasswordReset({ body: { email: found.email, redirectTo: "/wachtwoord-herstellen" } }));
}

export async function removeUser(memberId: string): Promise<ActionResult> {
  return run(async (organizationId, requestHeaders) => {
    const userId = await findUserId(organizationId, memberId);
    await auth.api.removeMember({ headers: requestHeaders, body: { memberIdOrEmail: memberId, organizationId } });
    await withdrawInvitations(organizationId, userId, "member");
  });
}
