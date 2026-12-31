import type { SitePlan } from "@/components/site/pricing";
import type { Surcharges } from "@/lib/plan-prices";

import type { Trackers } from "./cookies";

/** Afspraken van de website die de editor, de server en de pagina zelf delen. */

export type SiteLink = { label: string; href: string };
export type SitePicture = { id: string; alt: string; width: number; height: number };
export type Release = { version: string; intro: string; items: string[] };

export type SiteCategory = { id: string; kind: "article" | "question"; name: string; description: string };
export type ArticleCard = { slug: string; title: string; summary: string; categoryId: string | null };
export type PostCard = { slug: string; title: string; summary: string; cover: SitePicture | null; dateLabel: string };
export type SiteQuestionItem = { id: string; question: string; answer: string; categoryId: string | null; more: SiteLink };
export type SiteSearch = { query: string; results: { href: string; title: string; summary: string; kind: "article" | "question" }[] };

/** Wie er achter de website zit. Komt uit de bedrijfsgegevens in weFactly; wat leeg is, staat er niet. */
export type SiteCompany = { name: string; legalName: string; street: string; zipCode: string; city: string; country: string; email: string; phone: string; cocNumber: string; vatNumber: string; iban: string; accountHolder: string };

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
  categories: SiteCategory[];
  articles: ArticleCard[];
  posts: PostCard[];
  questions: SiteQuestionItem[];
  /** Of bezoekers zich voor de nieuwsbrief kunnen aanmelden. */
  hasNewsletter: boolean;
  /** Of weFactly een bericht van een bezoeker kan doorsturen. */
  hasContactForm: boolean;
  trackers: Trackers;
  company: SiteCompany | null;
  /** Waar de bezoeker in de kennisbank op zoekt. */
  search: SiteSearch | null;
  /** Adressen van pagina's, artikelen en berichten die online staan, zonder schuine streep vooraan. */
  publishedSlugs: string[];
};

/** Talen van de website. Alleen Nederlands staat nu aan; elke pagina bewaart al wel bij welke taal hij hoort. */
export const DEFAULT_LOCALE = "nl";
export const futureLocales = ["en", "de", "fr", "es"];

/** Vaste plekken voor artikelen, berichten en vragen. Het adres ligt vast en de pagina is niet te verwijderen, net als de homepage. */
export const ARTICLES_SLUG = "kennisbank";
export const POSTS_SLUG = "blog";
export const QUESTIONS_SLUG = "veelgestelde-vragen";
export const isFixedSlug = (slug: string) => ["", ARTICLES_SLUG, POSTS_SLUG, QUESTIONS_SLUG].includes(slug);

export type PageKind = "page" | "frame" | "article" | "post";
/** Het adres van een pagina, zonder schuine streep vooraan. */
export const pathOf = (kind: PageKind, slug: string) => (kind === "article" ? `${ARTICLES_SLUG}/${slug}` : kind === "post" ? `${POSTS_SLUG}/${slug}` : slug);

/** Adressen van de app zelf. Een nieuwe map in src/app hoort hier ook bij; een test controleert dat. */
export const appSlugs = [
  "afsluiten", "api", "beheer", "betalen", "beveiligen", "bevestigen", "dashboard", "facturen", "geblokkeerd", "hulp", "inloggen", "instellingen", "klanten", "nieuwsbrief", "offertes", "producten", "registreren", "uitnodiging", "wachtwoord-herstellen", "wachtwoord-vergeten", "website", "welkom",
];
export const isReservedSlug = (slug: string) => [...appSlugs, ...futureLocales, DEFAULT_LOCALE].includes(slug);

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

/** Hoe het bedrijf op de website heet, met de naam bij de KVK erachter als die anders is. */
export const companyLabel = (company: SiteCompany | null) => (!company ? "weFactly" : company.legalName && !company.name.includes(company.legalName) ? `${company.name} - by ${company.legalName}` : company.name);

/** Waar de vaste woorden tussen haken voor staan. */
export type Words = Pick<SiteData, "yearPrice" | "freeLimit" | "year" | "company">;
/** Vult de vaste woorden tussen haken in, en houdt het euroteken bij het bedrag. */
export const fillIn = (text: string, data: Words) => text.replaceAll("[prijs]", String(data.yearPrice)).replaceAll("[gratis]", String(data.freeLimit)).replaceAll("[jaar]", String(data.year)).replaceAll("[bedrijf]", companyLabel(data.company)).replace(/€ (?=\d)/g, "€\u00a0");
