import { requireOrganization } from "@/lib/session";
import { getOpenVisit } from "@/lib/visits";

/** Elke open pagina vraagt dit regelmatig op, zodat meteen te zien is dat een beheerder van weFactly inlogt of stopt. */
export async function GET() {
  const { organization } = await requireOrganization({ isBackground: true });
  return Response.json({ id: (await getOpenVisit(organization.id))?.id ?? null }, { headers: { "Cache-Control": "no-store" } });
}
