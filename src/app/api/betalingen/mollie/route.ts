import { and, eq } from "drizzle-orm";

import { db } from "@/db";
import { onlinePayment, subscriptionPayment } from "@/db/schema";
import { syncPlanPayment } from "@/lib/billing/subscriptions";
import { readLimited } from "@/lib/limited-body";
import { syncOnlinePayment } from "@/lib/online-payments";
import { PaymentError } from "@/lib/online-payments/mollie";

/**
 * Mollie meldt hier dat er iets is veranderd. Er staat alleen een nummer in; de stand halen we zelf op bij Mollie,
 * dus een valse melding kan geen factuur op betaald zetten.
 */
export async function POST(request: Request) {
  const body = await readLimited(request, 10_000);
  const providerId = new URLSearchParams(body ?? "").get("id");
  if (!providerId || providerId.length > 100) return new Response(null, { status: 400 });
  const [found] = await db
    .select({ id: onlinePayment.id })
    .from(onlinePayment)
    .where(and(eq(onlinePayment.provider, "mollie"), eq(onlinePayment.providerId, providerId)));
  const [forPlan] = found ? [] : await db.select({ id: subscriptionPayment.id }).from(subscriptionPayment).where(eq(subscriptionPayment.providerId, providerId));
  // Ook bij een onbekend nummer gewoon 200, anders blijft Mollie het proberen en is te raden welke nummers bestaan.
  if (!found && !forPlan) return new Response(null, { status: 200 });
  try {
    if (found) await syncOnlinePayment(found.id);
    else await syncPlanPayment(forPlan.id);
  } catch (error) {
    if (!(error instanceof PaymentError)) throw error;
    // Mollie probeert het later opnieuw.
    return new Response(null, { status: 503 });
  }
  return new Response(null, { status: 200 });
}
