import "server-only";

import { APIError } from "better-auth/api";

import { countHit, forgetHits, isAllowed, isUsedUp } from "@/lib/rate-limit";
import { VISITOR_HEADER } from "@/lib/visitor";

/**
 * Grenzen bij inloggen, naast de korte rem per bezoeker van de inlogmodule zelf.
 * Ze gelden per e-mailadres, dus van adres wisselen helpt niet. Ze zeggen ook niets over of een account bestaat.
 */

const QUARTER = 15 * 60;
const HOUR = 60 * 60;
/** Ruimer dan per bezoeker, zodat een ander je niet zomaar buitensluit. */
const WRONG_PER_ACCOUNT = 50;
const WRONG_PER_VISITOR = 10;
const MAILS_PER_ADDRESS = 5;
const SIGN_UPS_PER_VISITOR = 10;
const SIGN_UPS_TOTAL = 300;

type AuthCall = { path: string; body?: unknown; headers?: Headers };

const emailOf = (call: AuthCall) => String((call.body as { email?: unknown } | undefined)?.email ?? "").trim().toLowerCase().slice(0, 254);
const visitorOf = (call: AuthCall) => call.headers?.get(VISITOR_HEADER) ?? "";
const accountKey = (call: AuthCall) => `fout:${emailOf(call)}`;
const visitorKey = (call: AuthCall) => `fout:${emailOf(call)}:${visitorOf(call)}`;

function refuse(): never {
  throw new APIError("TOO_MANY_REQUESTS", { code: "TOO_MANY_ATTEMPTS", message: "Te veel pogingen." });
}

export function checkAuthLimits(call: AuthCall) {
  if (call.path === "/sign-in/email" && (isUsedUp(visitorKey(call), WRONG_PER_VISITOR, QUARTER) || isUsedUp(accountKey(call), WRONG_PER_ACCOUNT, QUARTER))) refuse();
  if ((call.path === "/request-password-reset" || call.path === "/send-verification-email") && !isAllowed(`mail:${call.path}:${emailOf(call)}`, MAILS_PER_ADDRESS, HOUR)) refuse();
  if (call.path === "/sign-up/email") {
    const visitor = visitorOf(call);
    if ((visitor && !isAllowed(`registreren:${visitor}`, SIGN_UPS_PER_VISITOR, HOUR)) || !isAllowed("registreren", SIGN_UPS_TOTAL, HOUR)) refuse();
  }
}

/** Na het inloggen: een fout telt mee, een goed wachtwoord begint opnieuw. */
export function noteSignIn(call: AuthCall, isWrong: boolean) {
  if (call.path !== "/sign-in/email") return;
  if (!isWrong) return forgetHits(visitorKey(call));
  countHit(visitorKey(call), QUARTER);
  countHit(accountKey(call), QUARTER);
}
