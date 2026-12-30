import "server-only";

import { headers } from "next/headers";

/** Rem op formulieren die iedereen zonder account kan versturen. Telt in het geheugen, dus een herstart begint opnieuw. */

const hits = new Map<string, number[]>();
const MAX_KEYS = 10_000;

function isAllowed(key: string, limit: number, seconds: number) {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((moment) => moment > now - seconds * 1000);
  if (recent.length >= limit) return false;
  hits.delete(key);
  hits.set(key, [...recent, now]);
  if (hits.size > MAX_KEYS) hits.delete(hits.keys().next().value!);
  return true;
}

/**
 * Mag deze bezoeker dit nog een keer doen? `total` geldt voor alle bezoekers samen,
 * want het adres van een bezoeker is na te maken als er geen proxy voor de server staat.
 */
export async function mayContinue(name: string, { perVisitor, total, seconds }: { perVisitor: number; total: number; seconds: number }) {
  const visitor = (await headers()).get("x-forwarded-for")?.split(",")[0].trim() || "onbekend";
  return isAllowed(`${name}:${visitor}`, perVisitor, seconds) && isAllowed(name, total, seconds);
}
