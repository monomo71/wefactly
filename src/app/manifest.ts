import type { MetadataRoute } from "next";

/** Naam en icoon als je weFactly op het beginscherm van een telefoon of computer zet. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "weFactly",
    short_name: "weFactly",
    description: "Facturatie en administratie",
    lang: "nl",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    icons: [
      { src: "/logo/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/logo/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
