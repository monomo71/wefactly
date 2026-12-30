import { timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";

import { db } from "@/db";
import { member, organization } from "@/db/schema";
import { appUrl, getMailAccount, NEWSLETTER, secretContext, storeMailAccount } from "@/lib/mail/account";
import { MailError } from "@/lib/mail/mail-error";
import { finishAuthorization } from "@/lib/mail/microsoft";
import { MICROSOFT_COOKIE, MICROSOFT_COOKIE_PATH, microsoftStateSchema } from "@/lib/mail/settings";
import { canManageOrganization } from "@/lib/roles";
import { getRestriction } from "@/lib/restrictions";
import { decrypt, encrypt } from "@/lib/secrets";
import { getReadySession } from "@/lib/session";

function isSame(a: string, b: string) {
  const [first, second] = [Buffer.from(a), Buffer.from(b)];
  return first.length === second.length && timingSafeEqual(first, second);
}

function readState(cookie: string | undefined) {
  const content = cookie ? decrypt(cookie, MICROSOFT_COOKIE) : null;
  if (!content) return null;
  const state = microsoftStateSchema.parse(JSON.parse(content));
  return state.expires > Date.now() ? state : null;
}

/** Microsoft stuurt de gebruiker hierheen terug na het geven van toestemming. */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const store = await cookies();
  const pending = readState(store.get(MICROSOFT_COOKIE)?.value);
  store.delete({ name: MICROSOFT_COOKIE, path: MICROSOFT_COOKIE_PATH });

  const page = pending?.owner === null ? "/beheer/e-mail" : pending?.owner === NEWSLETTER ? "/beheer/website/verzendadres" : "/instellingen/e-mail";
  const back = (result: string) => NextResponse.redirect(`${appUrl()}${page}?microsoft=${result}`, 303);

  const session = await getReadySession();
  if (!pending || session?.user.id !== pending.userId || !isSame(params.get("state") ?? "", pending.state)) return back("verlopen");

  // De rechten kunnen intussen zijn veranderd.
  const { owner } = pending;
  let name = "weFactly";
  if (owner === null || owner === NEWSLETTER) {
    if (session.user.role !== "admin") return back("verlopen");
  } else {
    const [membership] = await db
      .select({ role: member.role, name: organization.name })
      .from(member)
      .innerJoin(organization, eq(organization.id, member.organizationId))
      .where(and(eq(member.organizationId, owner), eq(member.userId, session.user.id)));
    if (!membership || !canManageOrganization(membership.role) || (await getRestriction(owner))) return back("verlopen");
    name = membership.name;
  }

  const code = params.get("code");
  if (!code) return back(/admin|AADSTS(65001|90094|90095)/i.test(`${params.get("error")} ${params.get("error_description")}`) ? "toestemming" : "geweigerd");
  try {
    const { email, refreshToken } = await finishAuthorization(code, pending.verifier);
    const current = await getMailAccount(owner);
    await storeMailAccount(owner, {
      provider: "microsoft",
      fromName: current?.fromName ?? name,
      fromEmail: email,
      host: "",
      port: 465,
      security: "tls",
      username: email,
      secret: encrypt(refreshToken, secretContext(owner)),
      copyToSelf: false,
      replyTo: current?.replyTo ?? "",
    });
    return back("verbonden");
  } catch (error) {
    if (!(error instanceof MailError)) throw error;
    console.error("Verbinden met Microsoft mislukt:", error.message);
    return back("mislukt");
  }
}
