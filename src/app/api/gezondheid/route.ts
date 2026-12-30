import { sql } from "drizzle-orm";

import { db } from "@/db";

export const dynamic = "force-dynamic";

/** Voor bewaking: antwoordt 200 als weFactly draait en de database bereikbaar is, anders 503. */
export async function GET() {
  const isHealthy = await Promise.race([db.execute(sql`select 1`).then(() => true, () => false), new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 3000))]);
  return Response.json({ ok: isHealthy }, { status: isHealthy ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
