import { unsubscribeByToken } from "@/lib/newsletter";

/** Afmelden met de knop in het mailprogramma zelf (List-Unsubscribe-Post). Die stuurt een POST, zonder dat iemand de pagina ziet. */
export async function POST(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  const isKnown = await unsubscribeByToken((await params).token, "Knop in het mailprogramma");
  return new Response(null, { status: isKnown ? 200 : 404 });
}
