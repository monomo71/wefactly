import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Het ontwikkelknopje lag over het menu; foutmeldingen blijven zichtbaar.
  devIndicators: false,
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
