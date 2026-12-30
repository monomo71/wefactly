import type { NextConfig } from "next";

import packageJson from "./package.json";
import { appSlugs } from "./src/lib/website/shared";

/** Schermen van de app horen niet in zoekmachines, op inloggen en registreren na. */
const privateSlugs = appSlugs.filter((slug) => !["api", "inloggen", "registreren"].includes(slug));

const nextConfig: NextConfig = {
  // Het versienummer staat alleen in package.json.
  env: { NEXT_PUBLIC_APP_VERSION: packageJson.version },
  // Het ontwikkelknopje lag over het menu; foutmeldingen blijven zichtbaar.
  devIndicators: false,
  headers: async () => privateSlugs.map((slug) => ({ source: `/${slug}/:path*`, headers: [{ key: "X-Robots-Tag", value: "noindex" }] })),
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
