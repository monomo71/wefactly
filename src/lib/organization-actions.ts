"use server";

import { randomBytes } from "node:crypto";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";

import { type ActionResult, runAuthAction } from "@/lib/action-result";
import { db } from "@/db";
import { invitation, organizationRestriction } from "@/db/schema";
import { auth } from "@/lib/auth";
import { getRestrictedOwnership } from "@/lib/restrictions";
import { getSession, requireSession } from "@/lib/session";

export async function createOrganization(name: string): Promise<ActionResult> {
  const parsed = z.string().trim().min(2).max(100).safeParse(name);
  if (!parsed.success) return { ok: false, message: "Vul een naam van 2 tot 100 tekens in." };

  const { user } = await requireSession();
  const restricted = await getRestrictedOwnership(user.id);
  if (restricted?.kind === "closing") return { ok: false, message: `${restricted.name} wordt verwijderd. Daarna kun je opnieuw beginnen.` };
  if (restricted) return { ok: false, message: `${restricted.name} is gepauzeerd of geblokkeerd. Los dat eerst op voordat je een nieuw bedrijf begint.` };

  const base = parsed.data
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  const slug = [base, randomBytes(4).toString("hex")].filter(Boolean).join("-");

  const result = await runAuthAction(async () =>
    auth.api.createOrganization({ headers: await headers(), body: { name: parsed.data, slug } }),
  );
  if (!result.ok) return result;
  redirect("/dashboard");
}

export async function switchOrganization(organizationId: string) {
  await requireSession();
  await auth.api.setActiveOrganization({ headers: await headers(), body: { organizationId } });
  redirect("/dashboard");
}

export async function acceptInvitation(invitationId: string): Promise<ActionResult> {
  if (!(await getSession())?.user.twoFactorEnabled) redirect("/beveiligen");
  const [restricted] = await db
    .select({ id: invitation.id })
    .from(invitation)
    .innerJoin(organizationRestriction, and(eq(organizationRestriction.organizationId, invitation.organizationId), isNull(organizationRestriction.endedAt)))
    .where(eq(invitation.id, String(invitationId)));
  if (restricted) return { ok: false, message: "Dit bedrijf kan nu geen nieuwe gebruikers toelaten. Vraag de eigenaar ernaar." };
  const result = await runAuthAction(async () =>
    auth.api.acceptInvitation({ headers: await headers(), body: { invitationId } }),
  );
  if (!result.ok) return result;
  redirect("/dashboard");
}
