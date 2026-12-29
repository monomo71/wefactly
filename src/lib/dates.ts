/** Datums zonder tijd zijn overal tekst als "2026-12-31". Zo verschuift er nooit een dag door een tijdzone. */

export function today() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Amsterdam" }).format(new Date());
}

export function addDays(date: string, days: number) {
  const result = new Date(`${date}T00:00:00Z`);
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
}

const short = new Intl.DateTimeFormat("nl-NL", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" });
const long = new Intl.DateTimeFormat("nl-NL", { dateStyle: "long", timeZone: "UTC" });

export function formatDate(date: string, style: "short" | "long" = "short") {
  return (style === "long" ? long : short).format(new Date(`${date}T00:00:00Z`));
}
