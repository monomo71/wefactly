import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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
