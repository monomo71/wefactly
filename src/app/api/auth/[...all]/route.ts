import { toNextJsHandler } from "better-auth/next-js";

import { auth } from "@/lib/auth";

const handlers = toNextJsHandler(auth);

/** Bedrijven, uitnodigingen en rollen lopen alleen via onze eigen acties. Die controleren ook of een bedrijf is gepauzeerd of geblokkeerd. */
function guard(handler: (request: Request) => Promise<Response>) {
  return async (request: Request) => (/^\/api\/auth\/+organization(\/|$)/i.test(decodeURIComponent(new URL(request.url).pathname)) ? new Response(null, { status: 404 }) : handler(request));
}

export const GET = guard(handlers.GET);
export const POST = guard(handlers.POST);
