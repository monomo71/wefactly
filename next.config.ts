import type { NextConfig } from "next";

import packageJson from "./package.json";

const nextConfig: NextConfig = {
  // Het versienummer staat alleen in package.json.
  env: { NEXT_PUBLIC_APP_VERSION: packageJson.version },
  // Het ontwikkelknopje lag over het menu; foutmeldingen blijven zichtbaar.
  devIndicators: false,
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
