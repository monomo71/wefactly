import { type NextRequest, NextResponse } from "next/server";

import { appSlugs } from "@/lib/website/shared";
import { trackerHosts } from "@/lib/website/tracker-hosts";

const isDevelopment = process.env.NODE_ENV === "development";
const isHttps = (process.env.BETTER_AUTH_URL ?? "").startsWith("https:");

/**
 * Vertelt de browser wat er op een pagina mag draaien. Alleen scripts met de code van dit ene bezoek worden uitgevoerd,
 * dus tekst van een ander die toch als script op een pagina belandt, doet niets.
 */
function contentPolicy(nonce: string, isWebsite: boolean) {
  const outside = isWebsite ? ` ${trackerHosts.join(" ")}` : "";
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDevelopment ? " 'unsafe-eval'" : ""}`,
    // Opmaak op losse onderdelen (style="...") heeft dit nodig.
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob:${outside}`,
    "font-src 'self' data:",
    `connect-src 'self'${isDevelopment ? " ws:" : ""}${outside}`,
    `frame-src 'self' blob:${isWebsite ? " https://*.googletagmanager.com https://*.doubleclick.net" : ""}`,
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'self'",
    ...(isHttps ? ["upgrade-insecure-requests"] : []),
  ].join("; ");
}

export function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const policy = contentPolicy(nonce, !appSlugs.includes(request.nextUrl.pathname.split("/")[1]));
  const headers = new Headers(request.headers);
  headers.set("x-nonce", nonce);
  headers.set("Content-Security-Policy", policy);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", policy);
  // De browser gebruikt dit adres daarna een jaar lang alleen nog met een beveiligde verbinding.
  if (isHttps) response.headers.set("Strict-Transport-Security", "max-age=31536000");
  return response;
}

export const config = {
  matcher: [
    {
      source: "/((?!api/|_next/static|_next/image|favicon.ico|icon.svg|apple-icon.png|robots.txt|sitemap.xml|manifest.webmanifest).*)",
      // Acties geven geen pagina terug, en een grote upload hoeft hier niet langs.
      missing: [{ type: "header", key: "next-action" }, { type: "header", key: "next-router-prefetch" }],
    },
  ],
};
