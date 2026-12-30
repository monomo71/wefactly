/** Cookies van de website: welke er zijn, en wat een bezoeker heeft gekozen. */

export type TrackerKey = "analytics" | "ads" | "meta";
/** Nummers van de diensten die in Beheer zijn ingevuld. Leeg is uit. */
export type Trackers = Record<TrackerKey, string>;
export type CookieCategory = "statistics" | "marketing";
type CookieInfo = { name: string; purpose: string; duration: string };

export const categories: Record<CookieCategory, { title: string; text: string }> = {
  statistics: { title: "Statistieken", text: "Zo zien we welke pagina's goed werken en wat beter kan." },
  marketing: { title: "Marketing", text: "We meten of onze advertenties werken, en kunnen je op andere sites een advertentie van weFactly laten zien." },
};

/** Een nieuwe dienst begint hier. Bezoekers krijgen de vraag dan vanzelf opnieuw. */
export const trackers: Record<TrackerKey, { category: CookieCategory; name: string; company: string; privacyUrl: string; cookies: CookieInfo[] }> = {
  analytics: {
    category: "statistics",
    name: "Google Analytics",
    company: "Google",
    privacyUrl: "https://policies.google.com/privacy",
    cookies: [{ name: "_ga, _ga_*", purpose: "Herkent dat je eerder op de site was, om bezoeken te tellen", duration: "2 jaar" }],
  },
  ads: {
    category: "marketing",
    name: "Google Ads",
    company: "Google",
    privacyUrl: "https://policies.google.com/privacy",
    cookies: [{ name: "_gcl_*", purpose: "Onthoudt of je via een advertentie kwam", duration: "90 dagen" }],
  },
  meta: {
    category: "marketing",
    name: "Meta",
    company: "Meta (Facebook en Instagram)",
    privacyUrl: "https://www.facebook.com/privacy/policy/",
    cookies: [{ name: "_fbp, _fbc", purpose: "Meet of een advertentie op Facebook of Instagram werkt", duration: "90 dagen" }],
  },
};
export const trackerKeys = Object.keys(trackers) as TrackerKey[];

/** Zonder deze werkt de site of het inloggen niet goed. Hiervoor is geen toestemming nodig. */
export const necessaryCookies: CookieInfo[] = [
  { name: "wefactly_cookies", purpose: "Onthoudt wat je bij cookies hebt gekozen", duration: "6 maanden" },
  { name: "better-auth.*", purpose: "Houdt je ingelogd in de app", duration: "7 dagen, of tot je uitlogt" },
  { name: "wefactly_bevestigd", purpose: "Onthoudt dat je net je wachtwoord hebt ingevuld", duration: "5 minuten" },
  { name: "wefactly-microsoft", purpose: "Beveiligt het koppelen van je Microsoft-mail", duration: "10 minuten" },
  { name: "sidebar_state", purpose: "Onthoudt of het menu in de app open staat", duration: "7 dagen" },
];

export const COOKIE_NAME = "wefactly_cookies";
export const COOKIE_SECONDS = 180 * 24 * 60 * 60;
export type Choices = Partial<Record<TrackerKey, boolean>>;

export const inUse = (config: Trackers) => trackerKeys.filter((key) => config[key]);

/** De waarde is `id|analytics:1,ads:0`. */
export const writeChoice = (id: string, choices: Choices) => `${id}|${trackerKeys.filter((key) => key in choices).map((key) => `${key}:${choices[key] ? 1 : 0}`).join(",")}`;

export function readChoice(value: string | undefined): Choices {
  const [, list = ""] = (value ?? "").split("|");
  const pairs = list.split(",").map((item) => item.split(":"));
  return Object.fromEntries(pairs.filter(([key, answer]) => trackerKeys.includes(key as TrackerKey) && (answer === "0" || answer === "1")).map(([key, answer]) => [key, answer === "1"]));
}

/** Over elke dienst moet de bezoeker iets hebben gezegd. */
export const mustAsk = (config: Trackers, choices: Choices) => inUse(config).some((key) => choices[key] === undefined);
