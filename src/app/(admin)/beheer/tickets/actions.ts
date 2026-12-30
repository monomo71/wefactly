"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import { ticket } from "@/db/schema";
import type { ActionResult } from "@/lib/action-result";
import { requirePlatformAdmin } from "@/lib/session";
import { getTicket, replyAsPlatform, type TicketResult } from "@/lib/ticket-store";
import { startVisit } from "@/lib/visits";

const GONE = { ok: false as const, message: "Dit ticket bestaat niet meer." };

export async function loadTicket(id: string): Promise<TicketResult> {
  await requirePlatformAdmin();
  const found = await getTicket(String(id), null);
  revalidatePath("/beheer", "layout");
  return found ? { ok: true, ticket: found } : GONE;
}

export async function answerAsPlatform(id: string, data: FormData): Promise<TicketResult> {
  const { user } = await requirePlatformAdmin();
  const result = await replyAsPlatform(String(id), { id: user.id, name: user.name }, data);
  revalidatePath("/beheer", "layout");
  return result;
}

/** Kijkt meteen mee bij het bedrijf van dit ticket, zonder iets te kunnen wijzigen. */
export async function visitFromTicket(id: string): Promise<ActionResult> {
  const { user, session } = await requirePlatformAdmin();
  const parsed = z.uuid().safeParse(id);
  const [found] = parsed.success ? await db.select({ organizationId: ticket.organizationId, number: ticket.number }).from(ticket).where(eq(ticket.id, parsed.data)) : [];
  if (!found) return GONE;
  // Zonder het onderwerp, want dat hoeft niet iedereen in het bedrijf te lezen.
  const isStarted = await startVisit({ organizationId: found.organizationId, sessionId: session.id, admin: { id: user.id, name: user.name }, reason: `We kijken mee om te helpen met bericht ${found.number}.`, canEdit: false });
  if (!isStarted) return GONE;
  redirect("/dashboard");
}
