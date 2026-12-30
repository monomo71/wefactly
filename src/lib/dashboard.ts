import { z } from "zod";

import { addDays, formatDate } from "@/lib/dates";

/** Indeling en grafiekkeuzes van het dashboard, en het rekenen met perioden. Bruikbaar op de server en in de browser. */

/** Een nieuwe tegel: zet hem hier in de lijst en maak de inhoud in app/(app)/dashboard/tiles.tsx. */
export const dashboardTiles = [
  { id: "stats", title: "Kerncijfers", width: "full" },
  { id: "attention", title: "Aandacht nodig", width: "half" },
  { id: "quotes", title: "Lopende offertes", width: "half" },
  { id: "revenue", title: "Omzet", width: "full" },
  { id: "products", title: "Best verkochte producten", width: "half" },
  { id: "customers", title: "Beste klanten", width: "half" },
] as const;
export type TileId = (typeof dashboardTiles)[number]["id"];

const placementSchema = z.object({ id: z.enum(dashboardTiles.map((tile) => tile.id)), width: z.enum(["half", "full"]), hidden: z.boolean() });
export const layoutSchema = z.array(placementSchema).max(100);
export type TilePlacement = z.infer<typeof placementSchema>;

export const defaultLayout: TilePlacement[] = dashboardTiles.map(({ id, width }) => ({ id, width, hidden: false }));

/** De bewaarde indeling, zonder tegels die niet meer bestaan. Nieuwe tegels komen onderaan. */
export function readLayout(stored: unknown): TilePlacement[] {
  const known = (Array.isArray(stored) ? stored : []).flatMap((item) => placementSchema.safeParse(item).data ?? []);
  const unique = [...new Map(known.map((item) => [item.id, item])).values()];
  return [...unique, ...defaultLayout.filter((item) => !unique.some(({ id }) => id === item.id))];
}

export const periodLabels = {
  months12: "Laatste 12 maanden",
  year: "Dit jaar",
  quarter: "Dit kwartaal",
  month: "Deze maand",
  lastMonth: "Vorige maand",
  lastQuarter: "Vorig kwartaal",
  lastYear: "Vorig jaar",
  custom: "Eigen periode",
} as const;
export const unitLabels = { week: "Per week", month: "Per maand", quarter: "Per kwartaal", year: "Per jaar" } as const;
export const compareLabels = { none: "Niet vergelijken", previous: "Vorige periode", lastYear: "Een jaar eerder", date: "Vanaf een datum" } as const;
export const chartLabels = { bar: "Staven", line: "Lijn", table: "Tabel" } as const;
export const measureLabels = { revenue: "Op omzet", quantity: "Op aantal" } as const;

type Unit = keyof typeof unitLabels;
const keysOf = <Key extends string>(labels: Record<Key, string>) => z.enum(Object.keys(labels) as [Key, ...Key[]]);

const MIN_DATE = "2000-01-01";
const MAX_DATE = "2099-12-31";
const MAX_DAYS = 20 * 366;
const isoDate = z.iso.date("Vul een geldige datum in.").refine((date) => date >= MIN_DATE && date <= MAX_DATE, "Vul een datum vanaf 2000 in.");

const periodFields = { period: keysOf(periodLabels), from: isoDate.optional(), to: isoDate.optional() };
type PeriodFields = { period: keyof typeof periodLabels; from?: string; to?: string };

function checkPeriod({ period, from, to }: PeriodFields, context: z.RefinementCtx) {
  if (period !== "custom") return;
  if (!from || !to) context.addIssue({ code: "custom", path: ["from"], message: "Vul een begin- en einddatum in." });
  else if (from > to) context.addIssue({ code: "custom", path: ["to"], message: "De einddatum ligt voor de begindatum." });
  else if (daysBetween(from, to) > MAX_DAYS) context.addIssue({ code: "custom", path: ["to"], message: "Kies een periode van hoogstens 20 jaar." });
}

export const trendSchema = z
  .object({ ...periodFields, unit: keysOf(unitLabels), compare: keysOf(compareLabels), compareFrom: isoDate.optional(), chart: keysOf(chartLabels) })
  .superRefine((value, context) => {
    checkPeriod(value, context);
    if (value.compare === "date" && !value.compareFrom) context.addIssue({ code: "custom", path: ["compareFrom"], message: "Vul de begindatum in." });
  });
export type TrendSettings = z.infer<typeof trendSchema>;
export const defaultTrend: TrendSettings = { period: "months12", unit: "month", compare: "none", chart: "bar" };

export const rankingSchema = z.object({ ...periodFields, measure: keysOf(measureLabels) }).superRefine(checkPeriod);
export type RankingSettings = z.infer<typeof rankingSchema>;
export const defaultRanking: RankingSettings = { period: "months12", measure: "revenue" };

/** Welke tegels eigen keuzes bewaren, en hoe die worden gecontroleerd. */
export const tileSettings = {
  revenue: { schema: trendSchema, fallback: defaultTrend },
  products: { schema: rankingSchema, fallback: defaultRanking },
  customers: { schema: rankingSchema, fallback: defaultRanking },
} as const;
export type ConfigurableTile = keyof typeof tileSettings;

/** Periode met de eerste en de laatste dag. */
export type Range = { from: string; to: string };

const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
const monthEnd = (date: string) => addDays(addMonths(`${date.slice(0, 7)}-01`, 1), -1);
const isMonthStart = (date: string) => date.endsWith("-01");
const isMonthEnd = (date: string) => date === monthEnd(date);
const monthIndex = (date: string) => Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7)) - 1;
const fromMonthIndex = (index: number) => `${String(Math.floor(index / 12)).padStart(4, "0")}-${String((index % 12) + 1).padStart(2, "0")}-01`;

/** Dezelfde dag, een aantal maanden verder. Bestaat die dag niet, dan de laatste van die maand. */
export function addMonths(date: string, months: number): string {
  const first = fromMonthIndex(monthIndex(date) + months);
  const next = fromMonthIndex(monthIndex(date) + months + 1);
  const day = addDays(first, Number(date.slice(8)) - 1);
  return day < next ? day : addDays(next, -1);
}

const quarterStart = (date: string) => fromMonthIndex(Math.floor(monthIndex(date) / 3) * 3);

/** Een lopende periode telt tot en met vandaag, zodat vergelijken eerlijk is. */
export function resolvePeriod({ period, from, to }: PeriodFields, today: string): Range {
  const month = `${today.slice(0, 7)}-01`;
  const year = `${today.slice(0, 4)}-01-01`;
  const quarter = quarterStart(today);
  switch (period) {
    case "custom":
      return from && to ? { from, to } : { from: addMonths(month, -11), to: today };
    case "year":
      return { from: year, to: today };
    case "quarter":
      return { from: quarter, to: today };
    case "month":
      return { from: month, to: today };
    case "lastMonth":
      return { from: addMonths(month, -1), to: addDays(month, -1) };
    case "lastQuarter":
      return { from: addMonths(quarter, -3), to: addDays(quarter, -1) };
    case "lastYear":
      return { from: addMonths(year, -12), to: addDays(year, -1) };
    default:
      return { from: addMonths(month, -11), to: today };
  }
}

type Shift = { months: number } | { days: number };

/** Hoe ver de vergelijking terug (of vooruit) ligt. In hele maanden als dat kan, zodat januari naast januari staat. */
function getShift({ period, compare, compareFrom }: Pick<TrendSettings, "period" | "compare" | "compareFrom">, { from, to }: Range): Shift | null {
  if (compare === "none") return null;
  if (compare === "lastYear") return { months: -12 };
  if (compare === "date") {
    if (!compareFrom) return null;
    return compareFrom.slice(8) === from.slice(8) ? { months: monthIndex(compareFrom) - monthIndex(from) } : { days: daysBetween(from, compareFrom) };
  }
  const months = { months12: 12, year: 12, lastYear: 12, quarter: 3, lastQuarter: 3, month: 1, lastMonth: 1, custom: 0 }[period];
  if (months > 0) return { months: -months };
  if (isMonthStart(from) && isMonthEnd(to)) return { months: monthIndex(from) - monthIndex(to) - 1 };
  return { days: -(daysBetween(from, to) + 1) };
}

const move = (date: string, shift: Shift) => ("months" in shift ? addMonths(date, shift.months) : addDays(date, shift.days));

function startOf(unit: Unit, date: string) {
  if (unit === "week") return addDays(date, -((new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7));
  if (unit === "month") return `${date.slice(0, 7)}-01`;
  return unit === "quarter" ? quarterStart(date) : `${date.slice(0, 4)}-01-01`;
}
const nextStart = (unit: Unit, start: string) => (unit === "week" ? addDays(start, 7) : addMonths(start, { month: 1, quarter: 3, year: 12 }[unit]));

function split(unit: Unit, { from, to }: Range): Range[] {
  const parts: Range[] = [];
  for (let start = startOf(unit, from); start <= to; start = nextStart(unit, start)) {
    const end = addDays(nextStart(unit, start), -1);
    parts.push({ from: start < from ? from : start, to: end > to ? to : end });
  }
  return parts;
}

/** Weeknummer volgens ISO: de week hoort bij het jaar van de donderdag. */
function weekNumber(date: string) {
  const thursday = addDays(startOf("week", date), 3);
  return Math.floor(daysBetween(`${thursday.slice(0, 4)}-01-01`, thursday) / 7) + 1;
}

const shortMonth = new Intl.DateTimeFormat("nl-NL", { month: "short", timeZone: "UTC" });
const longMonth = new Intl.DateTimeFormat("nl-NL", { month: "long", year: "numeric", timeZone: "UTC" });
export const formatRange = ({ from, to }: Range) => (from === to ? formatDate(from) : `${formatDate(from)} t/m ${formatDate(to)}`);

function describe(unit: Unit, part: Range, isLong: boolean) {
  const day = new Date(`${part.from}T00:00:00Z`);
  const year = part.from.slice(0, 4);
  const quarter = Math.floor(day.getUTCMonth() / 3) + 1;
  const suffix = isLong ? ` '${year.slice(2)}` : "";
  const isWhole = part.from === startOf(unit, part.from) && part.to === addDays(nextStart(unit, part.from), -1);
  const names = {
    week: [`wk ${weekNumber(part.from)}`, `Week ${weekNumber(part.from)}`],
    month: [`${shortMonth.format(day).replace(".", "")}${suffix}`, longMonth.format(day)],
    quarter: [`K${quarter}${suffix}`, `${quarter}e kwartaal ${year}`],
    year: [year, year],
  }[unit];
  if (unit === "week") return { label: names[0], fullLabel: `${names[1]} (${formatRange(part)})` };
  return { label: names[0], fullLabel: isWhole ? names[1] : formatRange(part) };
}

export type TrendPoint = { id: string; label: string; fullLabel: string; range: Range; compareRange: Range | null };
const MAX_POINTS = 60;
const units = Object.keys(unitLabels) as Unit[];

/** Verdeelt de periode in weken, maanden, kwartalen of jaren, met bij elk deel het stuk waarmee wordt vergeleken. */
export function planTrend(settings: TrendSettings, today: string) {
  const range = resolvePeriod(settings, today);
  // Honderden weken zijn niet te lezen; dan gaat het vanzelf per maand of langer.
  const unit = units.slice(units.indexOf(settings.unit)).find((item) => split(item, range).length <= MAX_POINTS) ?? "year";
  const parts = split(unit, range);
  const shift = getShift(settings, range);
  // Een hele maand hoort bij een hele maand, ook als die een dag langer duurt.
  const compareRange = shift && {
    from: move(range.from, shift),
    to: "months" in shift && isMonthEnd(range.to) ? monthEnd(move(range.to, shift)) : move(range.to, shift),
  };
  const isLong = range.from.slice(0, 4) !== range.to.slice(0, 4) && parts.length > (unit === "month" ? 12 : 1);
  const points: TrendPoint[] = parts.map((part, index) => ({
    id: part.from,
    ...describe(unit, part, isLong),
    range: part,
    compareRange: shift && compareRange && { from: move(part.from, shift), to: index === parts.length - 1 ? compareRange.to : addDays(move(parts[index + 1].from, shift), -1) },
  }));
  return { range, compareRange, unit, points };
}
