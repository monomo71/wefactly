"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import type { ActionResult } from "@/lib/action-result";
import { today } from "@/lib/dates";
import { type FormResult, invalid } from "@/lib/form-result";
import { getMailAccount } from "@/lib/mail/account";
import { countAudiences, listProblems, pauseMailing, planMailing, resumeMailing, setDailyMax, stopMailing } from "@/lib/newsletter-mailings";
import type { Audience } from "@/lib/newsletter-rules";
import { getNewsletter } from "@/lib/newsletter-store";
import { requirePlatformAdmin } from "@/lib/session";

const refresh = () => revalidatePath("/beheer/website/verzendingen");

const planSchema = z
  .object({ audience: z.enum(["all", "customers", "others"]), when: z.enum(["now", "later"]), date: z.string().default(""), time: z.string().default("") })
  .superRefine(({ when, date, time }, context) => {
    if (when === "now") return;
    if (!z.iso.date().safeParse(date).success) context.addIssue({ code: "custom", path: ["date"], message: "Kies een datum." });
    else if (date < today()) context.addIssue({ code: "custom", path: ["date"], message: "Deze datum is al geweest." });
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) context.addIssue({ code: "custom", path: ["time"], message: "Kies een tijd." });
  });

/** Controleert de keuzes. Met `isConfirmed` gaat de nieuwsbrief echt klaarstaan. */
export async function sendNewsletter(newsletterId: string, values: unknown, isConfirmed: boolean): Promise<FormResult & { total?: number }> {
  const { user } = await requirePlatformAdmin();
  const parsed = planSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error);
  const { audience, when, date, time } = parsed.data;
  const newsletter = await getNewsletter(String(newsletterId));
  if (!newsletter) return { ok: false, message: "Deze nieuwsbrief bestaat niet meer." };
  if (!newsletter.content.root.props?.subject) return { ok: false, message: "Deze nieuwsbrief heeft nog geen onderwerp." };
  if (newsletter.content.content.length === 0) return { ok: false, message: "Deze nieuwsbrief is nog leeg." };
  if (!(await getMailAccount(null))) return { ok: false, message: "Stel eerst de e-mail in bij Beheer, E-mail." };
  const total = (await countAudiences())[audience as Audience];
  if (total === 0 && when === "now") return { ok: false, message: "In deze groep zit nog niemand." };
  if (isConfirmed) {
    await planMailing(newsletter.id, newsletter.content, audience, when === "later" ? `${date} ${time}` : "", user.name);
    refresh();
    revalidatePath("/beheer/website/nieuwsbrieven");
  }
  return { ok: true, total };
}

export async function changeMailing(id: string, kind: "pause" | "resume" | "stop"): Promise<ActionResult> {
  await requirePlatformAdmin();
  const work = { pause: pauseMailing, resume: resumeMailing, stop: stopMailing }[kind];
  const isDone = z.uuid().safeParse(id).success && work !== undefined && (await work(id));
  refresh();
  return isDone ? { ok: true } : { ok: false, message: "Dat kan niet meer. De verzending is intussen veranderd." };
}

export async function loadProblems(id: string) {
  await requirePlatformAdmin();
  return listProblems(String(id));
}

export async function saveDailyMax(value: unknown): Promise<FormResult> {
  await requirePlatformAdmin();
  const parsed = z.object({ dailyMax: z.coerce.number({ error: "Vul een getal in." }).int("Vul een heel getal in.").min(1, "Kies minstens 1.").max(100_000, "Kies hoogstens 100.000.") }).safeParse({ dailyMax: value });
  if (!parsed.success) return invalid(parsed.error);
  await setDailyMax(parsed.data.dailyMax);
  refresh();
  return { ok: true };
}
