import "server-only";

import { headers } from "next/headers";

import { visitorAddress } from "@/lib/visitor";

/** Rem op alles wat iemand zonder account kan proberen of versturen. Telt in het geheugen, dus een herstart begint opnieuw. */

const hits = new Map<string, number[]>();
const MAX_KEYS = 100_000;

const recentHits = (key: string, seconds: number) => (hits.get(key) ?? []).filter((moment) => moment > Date.now() - seconds * 1000);

export const isUsedUp = (key: string, limit: number, seconds: number) => recentHits(key, seconds).length >= limit;

export function countHit(key: string, seconds: number) {
  const recent = recentHits(key, seconds);
  hits.delete(key);
  hits.set(key, [...recent, Date.now()]);
  if (hits.size > MAX_KEYS) hits.delete(hits.keys().next().value!);
}

export const forgetHits = (key: string) => void hits.delete(key);

/** Telt mee als het nog mag, en zegt of het mag. */
export function isAllowed(key: string, limit: number, seconds: number) {
  if (isUsedUp(key, limit, seconds)) return false;
  countHit(key, seconds);
  return true;
}

/** Mag deze bezoeker dit nog een keer doen? `total` geldt voor alle bezoekers samen, want soms weten we niet wie de bezoeker is. */
export async function mayContinue(name: string, { perVisitor, total, seconds }: { perVisitor: number; total: number; seconds: number }) {
  const visitor = visitorAddress(await headers());
  return (!visitor || isAllowed(`${name}:${visitor}`, perVisitor, seconds)) && isAllowed(name, total, seconds);
}
