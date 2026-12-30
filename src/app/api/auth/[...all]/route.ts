import { toNextJsHandler } from "better-auth/next-js";

import { auth } from "@/lib/auth";
import { readLimited } from "@/lib/limited-body";
import { VISITOR_HEADER, visitorAddress } from "@/lib/visitor";

const MAX_BYTES = 50_000;
const handlers = toNextJsHandler(auth);

/**
 * Bedrijven, uitnodigingen en rollen lopen alleen via onze eigen acties. Die controleren ook of een bedrijf is gepauzeerd of geblokkeerd.
 * De functies voor beheerders zijn dicht, want daarmee zou iemand ongezien als een ander kunnen inloggen.
 */
function guard(handler: (request: Request) => Promise<Response>) {
  return async (request: Request) => {
    if (/^\/api\/auth\/+(organization|admin)(\/|$)/i.test(decodeURIComponent(new URL(request.url).pathname))) return new Response(null, { status: 404 });
    const body = request.method === "GET" ? undefined : await readLimited(request, MAX_BYTES);
    if (body === null) return new Response(null, { status: 413 });
    const headers = new Headers(request.headers);
    const visitor = visitorAddress(request.headers);
    // Altijd overschrijven, anders kan een bezoeker deze header zelf meesturen.
    if (visitor) headers.set(VISITOR_HEADER, visitor);
    else headers.delete(VISITOR_HEADER);
    return handler(new Request(request.url, { method: request.method, headers, body }));
  };
}

export const GET = guard(handlers.GET);
export const POST = guard(handlers.POST);
