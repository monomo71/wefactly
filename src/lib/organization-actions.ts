"use server";

import { randomBytes } from "node:crypto";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";

import { type ActionResult, runAuthAction } from "@/lib/action-result";
import { auth } from "@/lib/auth";

export async function createOrganization(name: string): Promise<ActionResult> {
  const parsed = z.string().trim().min(2).max(100).safeParse(name);
  if (!parsed.success) return { ok: false, message: "Vul een naam van 2 tot 100 tekens in." };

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
  redirect("/");
}

export async function switchOrganization(organizationId: string) {
  await auth.api.setActiveOrganization({ headers: await headers(), body: { organizationId } });
  redirect("/");
}

export async function acceptInvitation(invitationId: string): Promise<ActionResult> {
  const result = await runAuthAction(async () =>
    auth.api.acceptInvitation({ headers: await headers(), body: { invitationId } }),
  );
  if (!result.ok) return result;
  redirect("/");
}
