import "server-only";

import { cookies } from "next/headers";
import { z } from "zod";

import { db } from "@/db";
import { mailAccount } from "@/db/schema";
import { type FormResult, invalid } from "@/lib/form-result";
import { getMailAccount, type MailOwner, NEWSLETTER, ofOwner, secretContext, storeMailAccount } from "@/lib/mail/account";
import { MailError } from "@/lib/mail/mail-error";
import { createAuthorization } from "@/lib/mail/microsoft";
import { sendMail } from "@/lib/mail/send";
import { createSmtpTransport, readPassword, toMailError } from "@/lib/mail/smtp";
import { encrypt } from "@/lib/secrets";

/** Instellingen voor e-mail. Wie `owner` mag wijzigen controleert de actie die dit aanroept. */

export type MailValues = Record<string, FormDataEntryValue>;

const fromName = z.string().trim().min(2, "Vul een naam in.").max(100, "Gebruik maximaal 100 tekens.").regex(/^[^\r\n]*$/, "Gebruik één regel.");
const fromEmail = z.string().trim().pipe(z.email("Vul een geldig e-mailadres in."));
const password = z.string().max(500, "Gebruik maximaal 500 tekens.").default("");
const replyTo = z.string().trim().default("").refine((value) => value === "" || z.email().safeParse(value).success, "Vul een geldig e-mailadres in.");
const copyToSelf = z.string().optional().transform((value) => value === "on");

const schema = z.discriminatedUnion("provider", [
  z.object({ provider: z.literal("google"), fromName, fromEmail, replyTo, password: password.transform((value) => value.replace(/\s/g, "")) }),
  z.object({ provider: z.literal("microsoft"), fromName, replyTo }),
  z.object({
    provider: z.literal("other"),
    fromName,
    fromEmail,
    replyTo,
    host: z.string().trim().toLowerCase().regex(/^[a-z0-9]([a-z0-9.-]{0,251}[a-z0-9])?$/, "Vul de naam van de server in, bijvoorbeeld smtp.voorbeeld.nl."),
    port: z.coerce.number("Vul een poort in.").int("Vul een poort in.").min(1, "Vul een poort in.").max(65535, "Vul een poort in."),
    security: z.enum(["tls", "starttls", "none"], "Maak een keuze."),
    username: z.string().trim().max(200, "Gebruik maximaal 200 tekens."),
    password,
    copyToSelf,
  }),
]);

/** Controleert de gegevens door in te loggen op de mailserver, en slaat ze pas daarna op. */
export async function saveMailSettings(owner: MailOwner, values: MailValues): Promise<FormResult> {
  const parsed = schema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error);
  const input = parsed.data;
  const current = await getMailAccount(owner);

  if (input.provider === "microsoft") {
    if (current?.provider !== "microsoft") return { ok: false, message: "Maak eerst verbinding met Microsoft." };
    await db.update(mailAccount).set({ fromName: input.fromName, replyTo: input.replyTo }).where(ofOwner(owner));
    return { ok: true };
  }

  const { password: newPassword, ...fields } = input;
  // Bij het verzendadres van de nieuwsbrief gelden dezelfde regels als bij weFactly zelf.
  const organizationId = owner === NEWSLETTER ? null : owner;
  const account =
    fields.provider === "google"
      ? { ...fields, organizationId, host: "smtp.gmail.com", port: 465, security: "tls" as const, username: fields.fromEmail, copyToSelf: false }
      : { ...fields, organizationId };

  // Het bewaarde wachtwoord gaat alleen naar de server en gebruiker waar het bij hoort.
  const isSameLogin = current?.provider === account.provider && current.host === account.host && current.port === account.port && current.security === account.security && current.username === account.username;
  if (account.username && !newPassword && !(isSameLogin && current.secret)) {
    return { ok: false, errors: { password: account.provider === "google" ? "Vul het app-wachtwoord in." : "Vul het wachtwoord in." } };
  }
  if (!account.username && account.security !== "none") return { ok: false, errors: { username: "Vul de gebruikersnaam in." } };

  try {
    const usedPassword = newPassword || (current && account.username ? readPassword(current) : "");
    const transport = await createSmtpTransport(account, usedPassword);
    await transport.verify();
    await storeMailAccount(owner, { ...fields, host: account.host, port: account.port, security: account.security, username: account.username, copyToSelf: account.copyToSelf, secret: account.username ? encrypt(usedPassword, secretContext(owner)) : "" });
    return { ok: true };
  } catch (error) {
    return { ok: false, message: toMailError(error, account).message };
  }
}

export async function removeMailSettings(owner: MailOwner): Promise<FormResult> {
  await db.delete(mailAccount).where(ofOwner(owner));
  return { ok: true };
}

export async function sendTestMail(owner: MailOwner, to: string): Promise<FormResult> {
  try {
    await sendMail(owner, {
      to: [to],
      subject: "Testmail van weFactly",
      text: "Gelukt! E-mail versturen vanuit weFactly werkt.\n\nJe hoeft niets met dit bericht te doen.",
    });
    return { ok: true };
  } catch (error) {
    if (!(error instanceof MailError)) throw error;
    return { ok: false, message: error.message };
  }
}

export const MICROSOFT_COOKIE = "wefactly-microsoft";
export const MICROSOFT_COOKIE_PATH = "/api/mail/microsoft";
export const microsoftStateSchema = z.object({ state: z.string(), verifier: z.string(), owner: z.string().nullable(), userId: z.string(), expires: z.number() });
export type ConnectResult = { ok: true; url: string } | { ok: false; message: string };

/** Begint de toestemming bij Microsoft. Een versleutelde cookie onthoudt wie dit voor welke organisatie doet. */
export async function startMicrosoft(owner: MailOwner, userId: string): Promise<ConnectResult> {
  const authorization = await createAuthorization();
  if (!authorization) return { ok: false, message: "De beheerder van weFactly moet de koppeling met Microsoft eerst instellen." };
  const { url, state, verifier } = authorization;
  const content: z.infer<typeof microsoftStateSchema> = { state, verifier, owner, userId, expires: Date.now() + 10 * 60_000 };
  (await cookies()).set(MICROSOFT_COOKIE, encrypt(JSON.stringify(content), MICROSOFT_COOKIE), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.BETTER_AUTH_URL?.startsWith("https://") ?? false,
    path: MICROSOFT_COOKIE_PATH,
    maxAge: 600,
  });
  return { ok: true, url };
}
