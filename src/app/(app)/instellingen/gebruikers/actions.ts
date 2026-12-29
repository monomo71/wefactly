"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { type ActionResult, runAuthAction } from "@/lib/action-result";
import { auth } from "@/lib/auth";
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

export async function inviteUser(input: { email: string; role: string }): Promise<ActionResult & { invitationId?: string }> {
  const parsed = z.object({ email: z.string().trim().pipe(z.email()), role: roleSchema }).safeParse(input);
  if (!parsed.success) return { ok: false, message: "Vul een geldig e-mailadres in." };

  let invitationId: string | undefined;
  const result = await run(async (organizationId, requestHeaders) => {
    const invitation = await auth.api.createInvitation({ headers: requestHeaders, body: { ...parsed.data, organizationId } });
    invitationId = invitation.id;
  });
  return { ...result, invitationId };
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
