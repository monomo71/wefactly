import { getReadySession } from "@/lib/session";
import { shareKey } from "@/lib/website/findability";
import { createShareImage } from "@/lib/website/share-image";
import { getPublishedPage, getSitePage, getWords } from "@/lib/website/store";

/** De laatst gemaakte afbeeldingen, want het tekenen kost rekentijd. */
const recent = new Map<string, { key: string; image: Buffer }>();
const MAX_RECENT = 200;

/** De afbeelding bij een gedeelde link. Een pagina die niet online staat, is alleen voor de beheerder. */
export async function GET(request: Request, { params }: { params: Promise<{ pageId: string }> }) {
  const page = await getSitePage((await params).pageId);
  if (!page || page.kind === "frame") return new Response(null, { status: 404 });
  const isOnline = (await getPublishedPage(page.slug, page.kind)) !== null;
  if (!isOnline && (await getReadySession())?.user.role !== "admin") return new Response(null, { status: 404 });
  const words = await getWords();
  const key = shareKey(page, words);
  let image = recent.get(page.id)?.key === key ? recent.get(page.id)!.image : null;
  if (!image) {
    image = await createShareImage(page, words);
    recent.delete(page.id);
    recent.set(page.id, { key, image });
    if (recent.size > MAX_RECENT) recent.delete(recent.keys().next().value!);
  }
  const isCurrent = new URL(request.url).searchParams.get("v") === key;
  const cache = !isOnline ? "private, no-store" : isCurrent ? "public, max-age=31536000, immutable" : "public, max-age=3600";
  return new Response(new Uint8Array(image), { headers: { "Content-Type": "image/jpeg", "Cache-Control": cache, "X-Content-Type-Options": "nosniff" } });
}
