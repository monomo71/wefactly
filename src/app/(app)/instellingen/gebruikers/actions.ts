"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { and, eq, gt } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import { invitation } from "@/db/schema";
import { type ActionResult, runAuthAction } from "@/lib/action-result";
import { auth } from "@/lib/auth";
import { getMailAccount } from "@/lib/mail/account";
import { MailError } from "@/lib/mail/mail-error";
import { sendInvitationMail } from "@/lib/mail/platform";
import { canManageOrganization } from "@/lib/roles";
import { requireOrganization } from "@/lib/session";

// better-auth controleert bij elke actie de rechten van de ingelogde gebruiker binnen deze organisatie.

const roleSchema = z.enum(["owner", "admin", "member"]);

async function run(action: (organizationId: string, requestHeaders: Headers) => Promise<unknown>): Promise<ActionResult> {
  const { organization } = await requireOrganization();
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
  if (!canManageOrganization(organization.role)) return { ok: false, message: "Je hebt hier geen rechten voor." };
  const [found] = await db
    .select({ id: invitation.id, email: invitation.email })
    .from(invitation)
    .where(and(eq(invitation.id, String(invitationId)), eq(invitation.organizationId, organization.id), eq(invitation.status, "pending"), gt(invitation.expiresAt, new Date())));
  if (!found) return { ok: false, message: "Deze uitnodiging is verlopen of al gebruikt." };
  try {
    await sendInvitationMail(found, organization, user);
    return { ok: true };
  } catch (error) {
    if (!(error instanceof MailError)) throw error;
    return { ok: false, message: error.message };
  }
}

export async function cancelInvitation(invitationId: string): Promise<ActionResult> {
  return run((_, requestHeaders) => auth.api.cancelInvitation({ headers: requestHeaders, body: { invitationId } }));
}

export async function changeRole(memberId: string, role: string): Promise<ActionResult> {
  const parsed = roleSchema.safeParse(role);
  if (!parsed.success) return { ok: false, message: "Kies een geldige rol." };
  return run((organizationId, requestHeaders) =>
    auth.api.updateMemberRole({ headers: requestHeaders, body: { memberId, role: parsed.data, organizationId } }),
  );
}

export async function removeUser(memberId: string): Promise<ActionResult> {
  return run((organizationId, requestHeaders) =>
    auth.api.removeMember({ headers: requestHeaders, body: { memberIdOrEmail: memberId, organizationId } }),
  );
}
