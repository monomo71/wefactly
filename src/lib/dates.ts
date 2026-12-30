/** Datums zonder tijd zijn overal tekst als "2026-12-31". Zo verschuift er nooit een dag door een tijdzone. */

export function today() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Amsterdam" }).format(new Date());
}

/** Automatische berichten over het bedrijf zelf gaan niet midden in de nacht weg. */
export const MAIL_HOUR = 9;

/** Het uur van nu in Nederland, van 0 tot en met 23. */
export const currentHour = () => Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: "Europe/Amsterdam" }).format(new Date()));

export function addDays(date: string, days: number) {
  const result = new Date(`${date}T00:00:00Z`);
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
}

/** Zelfde dag een aantal maanden later. Bestaat die dag niet, dan de laatste dag van die maand. */
export function addMonths(date: string, months: number) {
  const [year, month, day] = date.split("-").map(Number);
  const last = new Date(Date.UTC(year, month + months, 0)).getUTCDate();
  return new Date(Date.UTC(year, month - 1 + months, Math.min(day, last))).toISOString().slice(0, 10);
}

const short = new Intl.DateTimeFormat("nl-NL", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" });
const long = new Intl.DateTimeFormat("nl-NL", { dateStyle: "long", timeZone: "UTC" });

export function formatDate(date: string, style: "short" | "long" = "short") {
  return (style === "long" ? long : short).format(new Date(`${date}T00:00:00Z`));
}

const moment = new Intl.DateTimeFormat("nl-NL", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/Amsterdam" });
/** Dag en tijd in Nederland, bijvoorbeeld "1 maart 2026 om 03:00". */
export const formatMoment = (date: Date) => moment.format(date);

const time = new Intl.DateTimeFormat("nl-NL", { timeStyle: "short", timeZone: "Europe/Amsterdam" });
export const formatTime = (date: Date) => time.format(date);
