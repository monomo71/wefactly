import { and, eq } from "drizzle-orm";

import { db } from "@/db";
import { onlinePayment } from "@/db/schema";
import { syncOnlinePayment } from "@/lib/online-payments";
import { PaymentError } from "@/lib/online-payments/mollie";

/**
 * Mollie meldt hier dat er iets is veranderd. Er staat alleen een nummer in; de stand halen we zelf op bij Mollie,
 * dus een valse melding kan geen factuur op betaald zetten.
 */
export async function POST(request: Request) {
  const form = await request.formData().catch(() => null);
  const providerId = form?.get("id");
  if (typeof providerId !== "string" || providerId.length > 100) return new Response(null, { status: 400 });
  const [found] = await db
    .select({ id: onlinePayment.id })
    .from(onlinePayment)
    .where(and(eq(onlinePayment.provider, "mollie"), eq(onlinePayment.providerId, providerId)));
  // Ook bij een onbekend nummer gewoon 200, anders blijft Mollie het proberen en is te raden welke nummers bestaan.
  if (!found) return new Response(null, { status: 200 });
  try {
    await syncOnlinePayment(found.id);
  } catch (error) {
    if (!(error instanceof PaymentError)) throw error;
    // Mollie probeert het later opnieuw.
    return new Response(null, { status: 503 });
  }
  return new Response(null, { status: 200 });
}
