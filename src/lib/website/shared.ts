import type { SitePlan } from "@/components/site/pricing";
import type { Surcharges } from "@/lib/plan-prices";

/** Afspraken van de website die de editor, de server en de pagina zelf delen. */

export type SiteLink = { label: string; href: string };
export type SitePicture = { id: string; alt: string; width: number; height: number };
export type Release = { version: string; intro: string; items: string[] };

export type SiteBlock = { type: string; props: { id: string } & Record<string, unknown> };
/** Zoals Puck een pagina opslaat, met een eigen versienummer voor als de vorm ooit verandert. */
export type SiteContent = { version: 1; root: { props?: Record<string, unknown> }; content: SiteBlock[] };

/** Gegevens die blokken zelf ophalen, zodat ze altijd kloppen. */
export type SiteData = {
  plans: SitePlan[];
  surcharges: Surcharges;
  /** Prijs van Basis in hele euro's. */
  yearPrice: number;
  freeLimit: number;
  modules: { key: string; name: string; description: string }[];
  releases: Release[];
  year: number;
  /** Adressen van pagina's die online staan. */
  publishedSlugs: string[];
};

/** Talen van de website. Alleen Nederlands staat nu aan; elke pagina bewaart al wel bij welke taal hij hoort. */
export const DEFAULT_LOCALE = "nl";
export const futureLocales = ["en", "de", "fr", "es"];

/** Pagina's die nog komen. Een link ernaartoe blijft verborgen. */
const comingSlugs = ["blog", "kennisbank"];
/** Adressen van de app zelf. Een nieuwe map in src/app hoort hier ook bij; een test controleert dat. */
export const appSlugs = [
  "afsluiten", "api", "beheer", "betalen", "bevestigen", "dashboard", "facturen", "geblokkeerd", "hulp", "inloggen", "instellingen", "klanten", "offertes", "producten", "registreren", "uitnodiging", "wachtwoord-herstellen", "wachtwoord-vergeten", "website", "welkom",
];
export const isReservedSlug = (slug: string) => [...appSlugs, ...comingSlugs, ...futureLocales, DEFAULT_LOCALE].includes(slug);

/** Maakt van een titel een adres: "Voor zzp'ers" wordt "voor-zzpers". */
export const toSlug = (title: string) =>
  title
    .normalize("NFD")
    .replace(/[\u0300-\u036f'’]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/, "");

/** Alleen adressen die een bezoeker veilig kan openen. */
export function safeHref(href: string) {
  const value = href.trim();
  return /^(\/(?![/\\])|#|https?:\/\/|mailto:|tel:)/i.test(value) ? value : "#";
}
