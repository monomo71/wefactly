import { addDays } from "@/lib/dates";

export type Keep = { daily: number; weekly: number; monthly: number };

const localDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Amsterdam" });

/** Maandag van de week waarin de dag valt. */
function weekOf(day: string) {
  const weekday = (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7;
  return addDays(day, -weekday);
}

/**
 * Welke back-ups blijven: de nieuwste van elk van de laatste dagen, weken en maanden waarvan er een is.
 * Perioden zonder back-up tellen niet mee. Zo blijven er ook na een lange stilstand genoeg over.
 */
export function selectKept(backups: { id: string; createdAt: Date }[], keep: Keep) {
  const newestFirst = backups.toSorted((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  const kept = new Set<string>();
  const rules: [number, (day: string) => string][] = [
    [Math.max(1, keep.daily), (day) => day],
    [keep.weekly, weekOf],
    [keep.monthly, (day) => day.slice(0, 7)],
  ];
  for (const [amount, periodOf] of rules) {
    const periods = new Set<string>();
    for (const item of newestFirst) {
      const period = periodOf(localDay.format(item.createdAt));
      if (periods.has(period)) continue;
      if (periods.size >= amount) break;
      periods.add(period);
      kept.add(item.id);
    }
  }
  return kept;
}
