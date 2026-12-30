"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import { newsletterSubscriber } from "@/db/schema";
import type { ActionResult } from "@/lib/action-result";
import { type FormResult, invalid } from "@/lib/form-result";
import { getMailAccount } from "@/lib/mail/account";
import { listEvents, setNewsletterEnabled, unsubscribeById } from "@/lib/newsletter";
import { requirePlatformAdmin } from "@/lib/session";
import { saveTrackers } from "@/lib/website/store";

const GONE = { ok: false as const, message: "Dit adres staat niet meer in de lijst." };

export async function toggleNewsletter(isEnabled: boolean): Promise<ActionResult> {
  await requirePlatformAdmin();
  if (isEnabled && !(await getMailAccount(null))) return { ok: false, message: "Stel eerst de e-mail van weFactly in, want aanmelden gaat via een mail." };
  await setNewsletterEnabled(isEnabled === true);
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function loadEvents(id: string) {
  await requirePlatformAdmin();
  return z.uuid().safeParse(id).success ? listEvents(id) : [];
}

export async function unsubscribeSubscriber(id: string): Promise<ActionResult> {
  await requirePlatformAdmin();
  if (!z.uuid().safeParse(id).success || !(await unsubscribeById(id))) return GONE;
  revalidatePath("/beheer/website/nieuwsbrief");
  return { ok: true };
}

export async function deleteSubscriber(id: string): Promise<ActionResult> {
  await requirePlatformAdmin();
  if (!z.uuid().safeParse(id).success) return GONE;
  await db.delete(newsletterSubscriber).where(eq(newsletterSubscriber.id, id));
  revalidatePath("/beheer/website/nieuwsbrief");
  return { ok: true };
}

const trackersSchema = z.object({
  analytics: z.string().trim().toUpperCase().regex(/^(G-[A-Z0-9]{4,20})?$/, "Dit nummer begint met G-, bijvoorbeeld G-AB12CD34EF."),
  ads: z.string().trim().toUpperCase().regex(/^(AW-\d{6,20})?$/, "Dit nummer begint met AW-, bijvoorbeeld AW-123456789."),
  meta: z.string().trim().regex(/^(\d{10,20})?$/, "Dit nummer bestaat uit 10 tot 20 cijfers."),
});

export async function saveCookies(values: Record<string, FormDataEntryValue>): Promise<FormResult> {
  await requirePlatformAdmin();
  const parsed = trackersSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error);
  await saveTrackers(parsed.data);
  revalidatePath("/", "layout");
  return { ok: true };
}
