import { renderPreview } from "@/lib/newsletter-mail";
import { getNewsletter } from "@/lib/newsletter-store";
import { getReadySession } from "@/lib/session";

/** De nieuwsbrief zoals hij in de mail komt. Alleen voor de beheerder. */
export async function GET(_request: Request, { params }: { params: Promise<{ newsletterId: string }> }) {
  const found = (await getReadySession())?.user.role === "admin" ? await getNewsletter((await params).newsletterId) : null;
  if (!found) return new Response(null, { status: 404 });
  const { html } = await renderPreview(found.content);
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'" } });
}
