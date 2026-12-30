"use server";

import { revalidatePath } from "next/cache";

import type { FormResult } from "@/lib/form-result";
import { requireOrganization } from "@/lib/session";
import { scopeOf } from "@/lib/ticket-scope";
import { createTicket, getTicket, replyAsCustomer, type TicketResult } from "@/lib/ticket-store";

// Hulp vragen mag ook als het bedrijf is gepauzeerd: juist dan is er vaak een vraag.

type Failed = Extract<FormResult, { ok: false }>;
/** Een beheerder van weFactly die meekijkt schrijft niet namens het bedrijf. */
const viaPlatform: Failed = { ok: false, message: "Je kijkt mee als beheerder. Antwoorden doe je in Beheer, bij Tickets." };

export async function openTicket(id: string): Promise<TicketResult> {
  const { user, organization } = await requireOrganization();
  const ticket = await getTicket(String(id), scopeOf(organization, user.id), { markRead: !organization.visit });
  if (!ticket) return { ok: false, message: "Dit ticket bestaat niet meer, of je mag het niet bekijken." };
  revalidatePath("/hulp");
  return { ok: true, ticket };
}

export async function submitTicket(data: FormData): Promise<{ ok: true; id: string } | Failed> {
  const { user, organization } = await requireOrganization();
  if (organization.visit) return viaPlatform;
  const result = await createTicket({ id: organization.id, name: organization.name }, { id: user.id, name: user.name }, data);
  revalidatePath("/hulp");
  return result;
}

export async function answerTicket(id: string, data: FormData, isSolved: boolean): Promise<TicketResult> {
  const { user, organization } = await requireOrganization();
  if (organization.visit) return viaPlatform;
  const result = await replyAsCustomer(String(id), scopeOf(organization, user.id), { id: organization.id, name: organization.name }, { id: user.id, name: user.name }, data, isSolved === true);
  revalidatePath("/hulp");
  return result;
}
