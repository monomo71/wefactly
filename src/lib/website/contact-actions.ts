"use server";

import { z } from "zod";

import { type FormResult, invalid } from "@/lib/form-result";
import { sendContactMail } from "@/lib/mail/platform";
import { personName } from "@/lib/person-name";
import { mayContinue } from "@/lib/rate-limit";

import { getSiteCompany } from "./company";

const schema = z.object({
  name: personName,
  email: z.string().trim().max(254, "Dit e-mailadres is te lang.").pipe(z.email("Vul een geldig e-mailadres in.")),
  message: z.string().trim().min(10, "Schrijf iets meer, dan kunnen we je beter helpen.").max(5000, "Gebruik maximaal 5000 tekens."),
});

/** Een bericht van een bezoeker. Het gaat alleen per mail naar het adres op de website; weFactly bewaart het niet. */
export async function sendContactMessage(data: FormData): Promise<FormResult> {
  // Dit veld is onzichtbaar. Alleen een robot vult het in.
  if (data.get("website")) return { ok: true };
  const parsed = schema.safeParse({ name: data.get("name") ?? "", email: data.get("email") ?? "", message: data.get("message") ?? "" });
  if (!parsed.success) return invalid(parsed.error);
  const company = await getSiteCompany();
  if (!company?.email) return { ok: false, message: "Versturen kan nu niet. Probeer het later opnieuw." };
  if (!(await mayContinue("contact", { perVisitor: 5, total: 60, seconds: 3600 }))) return { ok: false, message: `Je hebt net al een paar berichten gestuurd. Probeer het over een uur opnieuw, of mail naar ${company.email}.` };
  if (!(await sendContactMail(company.email, parsed.data))) return { ok: false, message: `Je bericht is niet verstuurd. Mail het naar ${company.email}, dan komt het wel aan.` };
  return { ok: true };
}
