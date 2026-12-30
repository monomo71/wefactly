import { readImage } from "@/lib/images";
import { getPayable } from "@/lib/online-payments";

/** Het logo op de betaalpagina, voor iedereen met de betaallink. */
export async function GET(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  const payable = await getPayable((await params).token);
  const logoId = payable?.invoice.parties?.company.logoId;
  const image = logoId ? await readImage("logo", logoId, "groot").catch(() => null) : null;
  if (!image) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(image), { headers: { "Content-Type": "image/png", "Cache-Control": "private, max-age=3600", "X-Content-Type-Options": "nosniff" } });
}
