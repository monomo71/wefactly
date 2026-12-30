import { getRestoreJob } from "@/lib/backups/service";

/** Voortgang van het terugzetten. Zonder inloggen, want na het terugzetten bestaat de sessie niet meer. De id is niet te raden. */
export async function GET(_: Request, { params }: { params: Promise<{ jobId: string }> }) {
  const job = getRestoreJob((await params).jobId);
  return job ? Response.json(job, { headers: { "cache-control": "no-store" } }) : new Response(null, { status: 404 });
}
