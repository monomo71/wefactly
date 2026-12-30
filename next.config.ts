import type { NextConfig } from "next";

import packageJson from "./package.json";
import { appSlugs } from "./src/lib/website/shared";

/** Schermen van de app horen niet in zoekmachines, op inloggen en registreren na. */
const privateSlugs = appSlugs.filter((slug) => !["api", "inloggen", "registreren"].includes(slug));

/** Regels voor de browser die overal gelden. Wat er op een pagina mag draaien staat in src/proxy.ts. */
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Alleen voor het Docker-image. Met een vast nummer per versie laadt een open pagina na het bijwerken vanzelf opnieuw.
  ...(process.env.WEFACTLY_STANDALONE === "true" ? { output: "standalone" as const, deploymentId: packageJson.version.replaceAll(".", "-") } : {}),
  // Het versienummer staat alleen in package.json.
  env: { NEXT_PUBLIC_APP_VERSION: packageJson.version },
  // Het ontwikkelknopje lag over het menu; foutmeldingen blijven zichtbaar.
  devIndicators: false,
  headers: async () => [{ source: "/:path*", headers: securityHeaders }, ...privateSlugs.map((slug) => ({ source: `/${slug}/:path*`, headers: [{ key: "X-Robots-Tag", value: "noindex" }] }))],
  // Ruimte voor een productafbeelding van 10 MB plus de overige velden.
  experimental: { serverActions: { bodySizeLimit: "11mb" } },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
