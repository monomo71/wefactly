import { viewMailing } from "@/lib/newsletter-mail";
import { getRendered } from "@/lib/newsletter-mailings";
import { getReadySession } from "@/lib/session";

/** De mail zoals hij is verstuurd. Alleen voor de beheerder. */
export async function GET(_request: Request, { params }: { params: Promise<{ mailingId: string }> }) {
  const rendered = (await getReadySession())?.user.role === "admin" ? await getRendered((await params).mailingId) : null;
  if (!rendered) return new Response(null, { status: 404 });
  return new Response(viewMailing(rendered), { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'" } });
}
