"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { refused } from "@/lib/access";
import { cancelSubscription, changeRenewal, payMissedRenewal, resumeSubscription, startSubscription } from "@/lib/billing/subscriptions";
import { type FormResult, notAllowed } from "@/lib/form-result";
import { hasGift } from "@/lib/plans";
import { canManageOrganization } from "@/lib/roles";
import { requireOrganization } from "@/lib/session";

type Failure = Extract<FormResult, { ok: false }>;
const choiceSchema = z.object({ planId: z.string().min(1).max(100), term: z.enum(["year", "quarter", "month"]) });
const wrong: Failure = { ok: false, message: "Kies hoe je wilt betalen." };

async function requireManager(): Promise<{ ok: true; organization: { id: string; name: string } } | Failure> {
  const { organization } = await requireOrganization();
  if (organization.restriction) return refused(organization.restriction);
  if (!canManageOrganization(organization.role)) return notAllowed as Failure;
  return { ok: true, organization: { id: organization.id, name: organization.name } };
}

/** Geeft het adres van de betaalpagina. */
export async function choosePlan(planId: string, term: string, isAgreed: boolean): Promise<{ ok: true; url: string } | Failure> {
  const manager = await requireManager();
  if (!manager.ok) return manager;
  const choice = choiceSchema.safeParse({ planId, term });
  if (!choice.success) return wrong;
  if (isAgreed !== true) return { ok: false, message: "Zet eerst de schakelaar bij Automatisch verlengen aan." };
  if (await hasGift(manager.organization.id)) return { ok: false, message: "Je hebt nu een gratis gekregen pakket. Kiezen kan als dat is afgelopen." };
  return startSubscription(manager.organization, choice.data.planId, choice.data.term);
}

/** Betaalt de mislukte verlenging opnieuw. Geeft het adres van de betaalpagina. */
export async function payMissedPlan(): Promise<{ ok: true; url: string } | Failure> {
  const manager = await requireManager();
  if (!manager.ok) return manager;
  if (await hasGift(manager.organization.id)) return { ok: false, message: "Je hebt nu een gratis gekregen pakket. Je hoeft niets te betalen." };
  return payMissedRenewal(manager.organization);
}

export async function changePlan(planId: string, term: string): Promise<FormResult> {
  const manager = await requireManager();
  if (!manager.ok) return manager;
  const choice = choiceSchema.safeParse({ planId, term });
  if (!choice.success) return wrong;
  const result = await changeRenewal(manager.organization.id, choice.data.planId, choice.data.term);
  revalidatePath("/instellingen/pakket");
  return result;
}

export async function cancelPlan(): Promise<FormResult> {
  const manager = await requireManager();
  if (!manager.ok) return manager;
  const result = await cancelSubscription(manager.organization.id);
  revalidatePath("/instellingen/pakket");
  return result;
}

export async function resumePlan(): Promise<FormResult> {
  const manager = await requireManager();
  if (!manager.ok) return manager;
  const result = await resumeSubscription(manager.organization.id);
  revalidatePath("/instellingen/pakket");
  return result;
}
