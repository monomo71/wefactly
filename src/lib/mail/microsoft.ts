import "server-only";

import { createHash, randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import { mailAccount } from "@/db/schema";
import { appUrl, getPlatformSettings, type MailAccount, ownerOf, secretContext } from "@/lib/mail/account";
import { MailError } from "@/lib/mail/mail-error";
import { decrypt, encrypt } from "@/lib/secrets";

/**
 * Microsoft 365 werkt niet meer met een wachtwoord. De gebruiker geeft één keer toestemming bij Microsoft;
 * daarna versturen we via Microsoft Graph met een token dat steeds wordt ververst.
 */

const LOGIN_URL = process.env.MICROSOFT_LOGIN_URL ?? "https://login.microsoftonline.com";
const GRAPH_URL = process.env.MICROSOFT_GRAPH_URL ?? "https://graph.microsoft.com";
const SCOPE = "offline_access https://graph.microsoft.com/User.Read https://graph.microsoft.com/Mail.Send";
export const MICROSOFT_APP_CONTEXT = "microsoft-app";

export const microsoftRedirectUri = () => `${appUrl()}/api/mail/microsoft`;

export async function getMicrosoftApp() {
  const settings = await getPlatformSettings();
  const clientSecret = settings.microsoftSecret ? decrypt(settings.microsoftSecret, MICROSOFT_APP_CONTEXT) : null;
  if (!settings.microsoftClientId || !clientSecret) return null;
  return { clientId: settings.microsoftClientId, clientSecret, tenant: settings.microsoftTenant };
}

export async function createAuthorization() {
  const app = await getMicrosoftApp();
  if (!app) return null;
  const state = randomBytes(24).toString("base64url");
  const verifier = randomBytes(48).toString("base64url");
  const url = new URL(`${LOGIN_URL}/${encodeURIComponent(app.tenant)}/oauth2/v2.0/authorize`);
  url.search = new URLSearchParams({
    client_id: app.clientId,
    response_type: "code",
    response_mode: "query",
    redirect_uri: microsoftRedirectUri(),
    scope: SCOPE,
    state,
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    code_challenge_method: "S256",
    prompt: "select_account",
  }).toString();
  return { url: url.toString(), state, verifier };
}

const tokenSchema = z.object({ access_token: z.string().min(1), refresh_token: z.string().min(1).optional() });
const offline = () => new MailError("Microsoft is nu niet bereikbaar. Probeer het later opnieuw.");

async function requestToken(grant: Record<string, string>) {
  const app = await getMicrosoftApp();
  if (!app) throw new MailError("De koppeling met Microsoft is niet ingesteld in het beheer van weFactly.");
  const response = await fetch(`${LOGIN_URL}/${encodeURIComponent(app.tenant)}/oauth2/v2.0/token`, {
    method: "POST",
    body: new URLSearchParams({ client_id: app.clientId, client_secret: app.clientSecret, scope: SCOPE, ...grant }),
    signal: AbortSignal.timeout(15_000),
  }).catch(() => {
    throw offline();
  });
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const code = z.object({ error: z.string() }).safeParse(body).data?.error;
    console.error("Token van Microsoft mislukt:", response.status, code ?? "");
    if (response.status >= 500 || response.status === 429) throw offline();
    throw new MailError(
      code === "invalid_client"
        ? "Het clientgeheim van de Microsoft-koppeling klopt niet of is verlopen. De beheerder van weFactly kan dit herstellen."
        : "De verbinding met Microsoft is verlopen. Maak opnieuw verbinding bij de instellingen voor e-mail.",
      "account",
    );
  }
  const token = tokenSchema.safeParse(body);
  if (!token.success) throw offline();
  return token.data;
}

/** Ruilt de code na toestemming in, en leest van welk postvak die is. */
export async function finishAuthorization(code: string, verifier: string) {
  const token = await requestToken({ grant_type: "authorization_code", code, redirect_uri: microsoftRedirectUri(), code_verifier: verifier });
  if (!token.refresh_token) throw new MailError("Microsoft gaf geen blijvende toestemming. Probeer het opnieuw.");
  const response = await fetch(`${GRAPH_URL}/v1.0/me?$select=mail,userPrincipalName`, {
    headers: { authorization: `Bearer ${token.access_token}` },
    signal: AbortSignal.timeout(15_000),
  }).catch(() => {
    throw offline();
  });
  const profile = z.object({ mail: z.string().nullish(), userPrincipalName: z.string().nullish() }).safeParse(await response.json().catch(() => null));
  const email = z.email().safeParse(profile.data?.mail || profile.data?.userPrincipalName);
  if (!response.ok || !email.success) throw new MailError("Dit Microsoft-account heeft geen postvak.");
  return { email: email.data, refreshToken: token.refresh_token };
}

/** Verstuurt een compleet bericht (MIME). Microsoft zet het zelf bij Verzonden items. */
export async function sendWithMicrosoft(account: MailAccount, message: Buffer) {
  const context = secretContext(ownerOf(account));
  const refreshToken = decrypt(account.secret, context);
  if (!refreshToken) throw new MailError("De verbinding met Microsoft is niet meer te lezen. Maak opnieuw verbinding.", "account");
  const token = await requestToken({ grant_type: "refresh_token", refresh_token: refreshToken });
  if (token.refresh_token && token.refresh_token !== refreshToken) {
    await db
      .update(mailAccount)
      // Dit is geen wijziging door de gebruiker, dus updatedAt blijft staan.
      .set({ secret: encrypt(token.refresh_token, context), updatedAt: account.updatedAt })
      // Niet overschrijven als er intussen opnieuw is verbonden.
      .where(eq(mailAccount.secret, account.secret));
  }

  const response = await fetch(`${GRAPH_URL}/v1.0/me/sendMail`, {
    method: "POST",
    headers: { authorization: `Bearer ${token.access_token}`, "content-type": "text/plain" },
    body: message.toString("base64"),
    signal: AbortSignal.timeout(30_000),
  }).catch(() => {
    throw offline();
  });
  if (response.ok) return;
  console.error("Versturen via Microsoft mislukt:", response.status);
  if (response.status === 413) throw new MailError("De bijlage is te groot voor Microsoft.");
  if (response.status === 429) throw new MailError("Microsoft vindt dat er te veel mails tegelijk gaan. Probeer het over een paar minuten opnieuw.", "busy");
  if (response.status === 401 || response.status === 403) throw new MailError("Microsoft staat versturen vanuit dit postvak niet toe. Maak opnieuw verbinding.", "account");
  throw new MailError("Microsoft weigert het bericht. Controleer de ontvanger.", response.status < 500 ? "recipient" : "unknown");
}
