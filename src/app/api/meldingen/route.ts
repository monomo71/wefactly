import { getNotifications } from "@/lib/notifications";
import { requireOrganization } from "@/lib/session";

/** De bel in de bovenbalk vraagt dit regelmatig op. */
export async function GET() {
  const { organization, user } = await requireOrganization({ isBackground: true });
  return Response.json(await getNotifications(organization.id, user.id), { headers: { "Cache-Control": "no-store" } });
}
