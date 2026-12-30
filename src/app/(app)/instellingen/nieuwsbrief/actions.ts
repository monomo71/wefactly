"use server";

import { revalidatePath } from "next/cache";

import type { FormResult } from "@/lib/form-result";
import { isNewsletterOpen, requestSubscription, subscribeDirectly, unsubscribeByEmail } from "@/lib/newsletter";
import { requireSession } from "@/lib/session";

export async function saveNewsletter(values: Record<string, FormDataEntryValue>): Promise<FormResult> {
  const { user } = await requireSession();
  if (!("newsletter" in values)) await unsubscribeByEmail(user.email);
  else if (!(await isNewsletterOpen())) return { ok: false, message: "Aanmelden kan nu niet. Probeer het later opnieuw." };
  // Is het adres nooit bevestigd, dan kan het van iemand anders zijn.
  else if (user.emailVerified) await subscribeDirectly(user.email);
  else await requestSubscription(user.email, "Instellingen");
  revalidatePath("/instellingen/nieuwsbrief");
  return { ok: true };
}
