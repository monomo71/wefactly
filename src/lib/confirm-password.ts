import "server-only";

import { cookies, headers } from "next/headers";
import { APIError } from "better-auth/api";

import { auth } from "@/lib/auth";
import { decrypt, encrypt } from "@/lib/secrets";
import { getReadySession } from "@/lib/session";

/** Voor handelingen met grote gevolgen vult iemand eerst opnieuw het eigen wachtwoord in. Dat geldt daarna even voor deze sessie. */

const COOKIE = "wefactly_bevestigd";
const VALID_MS = 5 * 60 * 1000;
const MAX_WRONG = 5;
const LOCK_MS = 15 * 60 * 1000;
const state = globalThis as unknown as { wrongPasswords?: Map<string, { count: number; until: number }> };
const wrong = (state.wrongPasswords ??= new Map());
const contextOf = (sessionId: string) => `bevestigd:${sessionId}`;

/** Geeft een melding als het wachtwoord niet klopt, anders null. */
export async function confirmPassword(password: string): Promise<string | null> {
  const session = await getReadySession();
  if (!session) return "Log opnieuw in.";
  if (!password) return "Vul je wachtwoord in.";
  const userId = session.user.id;
  const tries = wrong.get(userId);
  if (tries && tries.until < Date.now()) wrong.delete(userId);
  else if (tries && tries.count >= MAX_WRONG) return "Te vaak een verkeerd wachtwoord. Probeer het over een kwartier opnieuw.";
  try {
    await auth.api.verifyPassword({ headers: await headers(), body: { password } });
  } catch (error) {
    if (!(error instanceof APIError)) throw error;
    wrong.set(userId, { count: (wrong.get(userId)?.count ?? 0) + 1, until: Date.now() + LOCK_MS });
    return "Dit wachtwoord klopt niet.";
  }
  wrong.delete(userId);
  const until = Date.now() + VALID_MS;
  (await cookies()).set(COOKIE, encrypt(String(until), contextOf(session.session.id)), {
    httpOnly: true,
    sameSite: "strict",
    secure: (process.env.BETTER_AUTH_URL ?? "").startsWith("https:"),
    path: "/",
    expires: new Date(until),
  });
  return null;
}

/** Is het wachtwoord in deze sessie zojuist bevestigd? */
export async function isPasswordConfirmed() {
  const [session, store] = await Promise.all([getReadySession(), cookies()]);
  const value = store.get(COOKIE)?.value;
  return Boolean(session && value && Number(decrypt(value, contextOf(session.session.id))) > Date.now());
}
