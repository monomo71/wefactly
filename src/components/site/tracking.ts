import { type Choices, COOKIE_NAME, COOKIE_SECONDS, type Trackers, writeChoice } from "@/lib/website/cookies";
import { appSlugs } from "@/lib/website/shared";

/** Laadt diensten die bezoekers meten, en alleen de diensten waar iemand ja op zei. */

type Fbq = ((...args: unknown[]) => void) & { callMethod?: (...args: unknown[]) => void; queue: unknown[]; loaded: boolean; version: string; push?: unknown };
type Page = Window & { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void; fbq?: Fbq; _fbq?: Fbq };

function load(src: string) {
  const script = document.createElement("script");
  script.async = true;
  script.src = src;
  document.head.append(script);
}

let measuredPage = "";

/** Telt deze pagina. Geeft een functie terug die weer opruimt. */
export function followVisitor(config: Trackers, choices: Choices, page: string) {
  const analytics = config.analytics && choices.analytics ? config.analytics : "";
  const ads = config.ads && choices.ads ? config.ads : "";
  const meta = config.meta && choices.meta ? config.meta : "";
  if (!analytics && !ads && !meta) return;
  const target = window as Page;

  if ((analytics || ads) && !target.gtag) {
    const layer = (target.dataLayer ??= []);
    // Google leest alleen het echte `arguments`, geen gewone lijst.
    target.gtag = function () {
      // eslint-disable-next-line prefer-rest-params
      layer.push(arguments);
    };
    const allow = (value: boolean) => (value ? "granted" : "denied");
    target.gtag("consent", "default", { analytics_storage: allow(Boolean(analytics)), ad_storage: allow(Boolean(ads)), ad_user_data: allow(Boolean(ads)), ad_personalization: allow(Boolean(ads)) });
    target.gtag("js", new Date());
    for (const id of [analytics, ads]) if (id) target.gtag("config", id);
    load(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(analytics || ads)}`);
  }
  if (meta && !target.fbq) {
    const fbq = function (...args: unknown[]) {
      if (fbq.callMethod) fbq.callMethod(...args);
      else fbq.queue.push(args);
    } as Fbq;
    Object.assign(fbq, { queue: [], loaded: true, version: "2.0", push: fbq });
    target.fbq = target._fbq = fbq;
    fbq("init", meta);
    load("https://connect.facebook.net/en_US/fbevents.js");
  }
  // Google volgt een volgende pagina zelf, Meta niet.
  if (meta && measuredPage !== page) target.fbq?.("track", "PageView");
  measuredPage = page;

  document.addEventListener("click", leaveForApp, true);
  return () => document.removeEventListener("click", leaveForApp, true);
}

/** Naar de app gaat met een nieuwe pagina, zodat de diensten daar niet meekijken met klanten en facturen. */
function leaveForApp(event: MouseEvent) {
  const link = event.target instanceof Element ? event.target.closest("a") : null;
  if (link && link.origin === location.origin && appSlugs.includes(link.pathname.split("/")[1])) event.stopPropagation();
}

/** Onthoudt de keuze in de browser. */
export function keepChoice(id: string, choices: Choices) {
  document.cookie = `${COOKIE_NAME}=${encodeURIComponent(writeChoice(id, choices))}; path=/; max-age=${COOKIE_SECONDS}; samesite=lax${location.protocol === "https:" ? "; secure" : ""}`;
}

/** Na het intrekken van toestemming: cookies weg en de pagina opnieuw, zonder de diensten. */
export function forgetVisitor() {
  const domains = ["", ...location.hostname.split(".").map((_, index, parts) => `; domain=.${parts.slice(index).join(".")}`)];
  for (const name of document.cookie.split("; ").map((item) => item.split("=")[0]).filter((item) => /^_(ga|gid|gcl|gac|fb)/.test(item))) {
    for (const domain of domains) document.cookie = `${name}=; path=/; max-age=0${domain}`;
  }
  location.reload();
}
