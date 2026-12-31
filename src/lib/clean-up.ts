import "server-only";

import { lt } from "drizzle-orm";

import { db } from "@/db";
import { cookieChoice, session } from "@/db/schema";

const DAY = 24 * 60 * 60 * 1000;
/** Deze termijnen staan ook in de privacyverklaring. */
const SESSION_DAYS = 30;
const COOKIE_CHOICE_DAYS = 365;

/** Haalt sporen van bezoekers en gebruikers weg die niet meer nodig zijn. */
export async function cleanTraces() {
  await db.delete(session).where(lt(session.expiresAt, new Date(Date.now() - SESSION_DAYS * DAY)));
  await db.delete(cookieChoice).where(lt(cookieChoice.createdAt, new Date(Date.now() - COOKIE_CHOICE_DAYS * DAY)));
}
