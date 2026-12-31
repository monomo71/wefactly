import { isServerHealthy } from "@/lib/monitoring";

export const dynamic = "force-dynamic";

/** Voor bewaking: 503 als de schijf bijna vol is of er al twee dagen geen goede back-up is. Wat er is, staat alleen in Beheer. */
export async function GET() {
  const isHealthy = await Promise.race([isServerHealthy(), new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 5000))]);
  return Response.json({ ok: isHealthy }, { status: isHealthy ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
