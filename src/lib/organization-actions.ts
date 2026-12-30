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
import { requireSession } from "@/lib/session";

const creating = new Set<string>();

export async function createOrganization(name: string): Promise<ActionResult> {
  const parsed = z.string().trim().min(2).max(100).refine((text) => !/[\r\n<>]|:\/\/|www\./i.test(text)).safeParse(name);
  if (!parsed.success) return { ok: false, message: "Vul een naam van 2 tot 100 tekens in, zonder webadres." };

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

  // Eén tegelijk, anders is het maximum per gebruiker te omzeilen door vaak tegelijk te klikken.
  if (creating.has(user.id)) return { ok: false, message: "Je bedrijf wordt al gemaakt. Wacht even." };
  creating.add(user.id);
  const requestHeaders = await headers();
  const result = await runAuthAction(() => auth.api.createOrganization({ headers: requestHeaders, body: { name: parsed.data, slug } })).finally(() => creating.delete(user.id));
  if (!result.ok) return result;
  redirect("/dashboard");
}

export async function switchOrganization(organizationId: string) {
  await requireSession();
  await auth.api.setActiveOrganization({ headers: await headers(), body: { organizationId } });
  redirect("/dashboard");
}

export async function acceptInvitation(invitationId: string): Promise<ActionResult> {
  await requireSession();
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
