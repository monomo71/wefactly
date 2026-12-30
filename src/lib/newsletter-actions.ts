"use server";

import { after } from "next/server";

import { confirmSubscription, isNewsletterOpen, requestSubscription, unsubscribeByToken } from "@/lib/newsletter";
import { subscriberEmail } from "@/lib/newsletter-rules";
import { mayContinue } from "@/lib/rate-limit";

export type SubscribeResult = { ok: true } | { ok: false; message: string };

/** Aanmelden op de website. Het antwoord verraadt niet of een adres al bekend is. */
export async function subscribe(data: FormData): Promise<SubscribeResult> {
  // Dit veld is onzichtbaar. Alleen een robot vult het in.
  if (data.get("website")) return { ok: true };
  const email = subscriberEmail.safeParse(data.get("email"));
  if (!email.success) return { ok: false, message: email.error.issues[0].message };
  if (!(await isNewsletterOpen())) return { ok: false, message: "Aanmelden kan nu niet. Probeer het later opnieuw." };
  if (!(await mayContinue("nieuwsbrief", { perVisitor: 5, total: 300, seconds: 3600 }))) return { ok: false, message: "Je hebt dit net al een paar keer gedaan. Probeer het over een uur opnieuw." };
  const page = String(data.get("page") ?? "").replace(/[^a-z0-9/-]/gi, "").slice(0, 150);
  after(() => requestSubscription(email.data, `Website, ${page || "/"}`));
  return { ok: true };
}

export const confirmNewsletter = async (token: string): Promise<boolean> => confirmSubscription(String(token));
export const leaveNewsletter = async (token: string): Promise<boolean> => unsubscribeByToken(String(token));
