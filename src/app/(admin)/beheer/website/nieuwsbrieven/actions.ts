"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import type { ActionResult } from "@/lib/action-result";
import type { SaveResult } from "@/lib/form-result";
import { MailError } from "@/lib/mail/mail-error";
import { firstNewsletter } from "@/lib/newsletter-defaults";
import { readNewsletter, sendTest } from "@/lib/newsletter-mail";
import { createNewsletter, deleteNewsletter, getNewsletter, saveNewsletter } from "@/lib/newsletter-store";
import { requirePlatformAdmin } from "@/lib/session";
import type { SiteContent } from "@/lib/website/shared";

const GONE = { ok: false as const, message: "Deze nieuwsbrief bestaat niet meer." };
const refresh = () => revalidatePath("/beheer/website/nieuwsbrieven");

/** Een nieuwe nieuwsbrief, of een kopie van een andere. */
export async function addNewsletter(copyOf?: string): Promise<SaveResult> {
  await requirePlatformAdmin();
  const original = copyOf ? await getNewsletter(String(copyOf)) : null;
  if (copyOf && !original) return GONE;
  const content = original ? { ...original.content, root: { props: { ...original.content.root.props, subject: `${original.subject} kopie` } } } : firstNewsletter;
  const id = await createNewsletter(content);
  refresh();
  return { ok: true, id };
}

export async function removeNewsletter(id: string): Promise<ActionResult> {
  await requirePlatformAdmin();
  if (!z.uuid().safeParse(id).success) return GONE;
  await deleteNewsletter(id);
  refresh();
  return { ok: true };
}

/** Bewaart de nieuwsbrief uit de editor, en stuurt bij `test` een proef naar de beheerder zelf. */
export async function storeNewsletter(id: string, revision: number, content: SiteContent, test: boolean): Promise<{ ok: true; revision: number } | { ok: false; message: string; revision?: number }> {
  const { user } = await requirePlatformAdmin();
  if (!(await getNewsletter(String(id)))) return GONE;
  const valid = readNewsletter(content);
  if (!valid) return { ok: false, message: "Deze inhoud kan weFactly niet opslaan. Maak je laatste wijziging ongedaan." };
  const next = await saveNewsletter(id, Number(revision), valid);
  if (next === null) return { ok: false, message: "Deze nieuwsbrief is intussen ergens anders gewijzigd. Vernieuw de pagina om verder te gaan." };
  if (!test) return { ok: true, revision: next };
  if (!valid.root.props?.subject) return { ok: false, revision: next, message: "Vul eerst een onderwerp in. Klik daarvoor naast de mail." };
  try {
    await sendTest(valid, user.email);
  } catch (error) {
    if (!(error instanceof MailError)) throw error;
    return { ok: false, revision: next, message: error.message };
  }
  return { ok: true, revision: next };
}
