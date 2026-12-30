import Link from "next/link";
import { and, asc, between, eq, gte, sql, sum } from "drizzle-orm";
import { ChartColumnIcon } from "lucide-react";

import { EmptyState } from "@/components/template/empty-state";
import { Panel } from "@/components/template/panel";
import { RankingChart } from "@/components/template/ranking-chart";
import { StatTiles } from "@/components/template/stat-tiles";
import { StatusPill, type Tone } from "@/components/template/status-pill";
import { SummaryList } from "@/components/template/summary-list";
import { TrendChart, TrendLegend } from "@/components/template/trend-chart";
import { db } from "@/db";
import { invoice, quote } from "@/db/schema";
import { formatRange, measureLabels, type TileId, unitLabels } from "@/lib/dashboard";
import { formatDate, today } from "@/lib/dates";
import { openAmount, roundEuros, toDueFields } from "@/lib/invoice";
import { formatEuro, formatQuantity } from "@/lib/price";
import { type Advice, adviceLabels } from "@/lib/reminders";
import { requireOrganization } from "@/lib/session";

import { getTileSettings, getTopCustomers, getTopProducts, getTrend, getUnsettled, isFinal } from "./data";
import { RankingControls, TrendControls } from "./tile-controls";

const LIST_SIZE = 5;
const ATTENTION_SIZE = 8;
const adviceTones: Record<Advice, Tone> = { remind: "blue", notice: "amber", collect: "red", call: "purple", wait: "neutral", collection: "neutral" };
const isPassive = (advice: Advice) => advice === "wait" || advice === "collection";

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;
const isWaiting = (organizationId: string) => and(eq(quote.organizationId, organizationId), eq(quote.status, "sent"), gte(quote.validUntil, today()));
const allLink = (href: string, label: string) => (
  <Link href={href} className="text-xs whitespace-nowrap underline underline-offset-4 hover:no-underline">{label}</Link>
);

async function StatsTile() {
  const { organization } = await requireOrganization();
  const year = today().slice(0, 4);
  const [[revenue], { unsettled, overdue }, [waiting]] = await Promise.all([
    db.select({ total: sum(invoice.totalExcl) }).from(invoice).where(and(isFinal(organization.id), between(invoice.invoiceDate, `${year}-01-01`, `${year}-12-31`))),
    getUnsettled(),
    db.select({ total: sum(quote.totalIncl), count: sql<number>`count(*)::int` }).from(quote).where(isWaiting(organization.id)),
  ]);
  const open = roundEuros(unsettled.reduce((total, item) => total + openAmount(toDueFields(item.invoice)), 0));
  const late = roundEuros(overdue.reduce((total, { due }) => total + due.amount, 0));
  return (
    <StatTiles
      stats={[
        { label: `Omzet ${year}`, value: formatEuro(Number(revenue.total ?? 0)), hint: "Exclusief btw" },
        { label: "Openstaand", value: formatEuro(open), hint: "Inclusief btw, na aftrek van betalingen en credits" },
        { label: "Verlopen", value: formatEuro(late), hint: plural(overdue.length, "factuur", "facturen") },
        { label: "Lopende offertes", value: formatEuro(Number(waiting.total ?? 0)), hint: plural(waiting.count, "offerte", "offertes") },
      ]}
    />
  );
}

async function AttentionTile() {
  const { overdue } = await getUnsettled();
  // Waar iets te doen is eerst, daarna wat het langst te laat is.
  const sorted = overdue.toSorted((a, b) => Number(isPassive(a.advice)) - Number(isPassive(b.advice)) || a.due.dueDate.localeCompare(b.due.dueDate));
  return (
    <Panel title="Aandacht nodig" hint="Facturen die te laat zijn, met advies" action={allLink("/facturen", "Alle facturen")}>
      <SummaryList
        empty="Geen verlopen facturen."
        items={sorted.slice(0, ATTENTION_SIZE).map(({ item, due, advice, phone }) => ({
          id: item.id,
          title: item.parties?.customer.name ?? "",
          detail: [
            `${item.number}, ${due.term === "deposit" ? "aanbetaling " : ""}vervallen op ${formatDate(due.dueDate)}`,
            advice === "call" && (phone || "geen telefoonnummer bekend"),
          ].filter(Boolean).join(", "),
          value: formatEuro(due.amount),
          tone: "destructive",
          href: `/facturen?herinner=${item.id}`,
          badge: <StatusPill tone={adviceTones[advice]}>{adviceLabels[advice]}</StatusPill>,
        }))}
      />
    </Panel>
  );
}

async function QuotesTile() {
  const { organization } = await requireOrganization();
  const rows = await db.select().from(quote).where(isWaiting(organization.id)).orderBy(asc(quote.validUntil)).limit(LIST_SIZE);
  return (
    <Panel title="Lopende offertes" hint="Eerst aflopend bovenaan" action={allLink("/offertes", "Alle offertes")}>
      <SummaryList
        empty="Geen lopende offertes."
        items={rows.map((item) => ({
          id: item.id,
          title: item.parties?.customer.name ?? "",
          detail: `${item.number}, geldig tot en met ${formatDate(item.validUntil)}`,
          value: formatEuro(Number(item.totalIncl)),
        }))}
      />
    </Panel>
  );
}

const percentFormat = new Intl.NumberFormat("nl-NL", { style: "percent", maximumFractionDigits: 1, signDisplay: "exceptZero" });

async function RevenueTile() {
  const settings = await getTileSettings("revenue");
  const { range, compareRange, unit, points, revenueIn, compareIn } = await getTrend(settings);
  const total = revenueIn(range);
  const before = compareRange && compareIn ? compareIn(compareRange) : null;
  const chartPoints = points.map(({ id, label, fullLabel, range: part, compareRange: other }) => ({
    id,
    label,
    fullLabel,
    value: revenueIn(part),
    compare: other && compareIn ? { value: compareIn(other), label: formatRange(other) } : undefined,
  }));
  const isEmpty = chartPoints.every((point) => point.value === 0 && !point.compare?.value);
  const change = before !== null && before > 0 ? total / before - 1 : null;
  return (
    <Panel title="Omzet" hint="Definitieve facturen op factuurdatum, exclusief btw">
      <TrendControls initial={settings} today={today()}>
        {isEmpty ? (
          <EmptyState icon={ChartColumnIcon} title="Geen omzet in deze periode" description="Kies een andere periode. Een factuur telt mee zodra je hem definitief maakt." />
        ) : (
          <>
            <TrendLegend items={[{ series: 1, label: formatRange(range), value: formatEuro(total) }, ...(compareRange && before !== null ? [{ series: 2 as const, label: formatRange(compareRange), value: formatEuro(before) }] : [])]}>
              {change !== null && <StatusPill tone={change > 0 ? "green" : change < 0 ? "red" : "neutral"}>{percentFormat.format(change)}</StatusPill>}
            </TrendLegend>
            {unit !== settings.unit && <p className="text-xs text-muted-foreground">Deze periode is te lang voor {unitLabels[settings.unit].toLowerCase()}. Je ziet de omzet {unitLabels[unit].toLowerCase()}.</p>}
            <TrendChart label={`Omzet ${unitLabels[unit].toLowerCase()}, ${formatRange(range)}`} kind={settings.chart} points={chartPoints} />
          </>
        )}
      </TrendControls>
    </Panel>
  );
}

async function ProductsTile() {
  const settings = await getTileSettings("products");
  const { range, rows } = await getTopProducts(settings);
  const byQuantity = settings.measure === "quantity";
  return (
    <Panel title="Best verkochte producten" hint="Exclusief btw. Factuurregels zonder product tellen niet mee.">
      <RankingControls tile="products" measures={measureLabels} initial={settings} today={today()}>
        <RankingChart
          label={`Best verkochte producten, ${formatRange(range)}`}
          tone="green"
          empty="Geen producten verkocht in deze periode."
          items={rows.map((row) => {
            const quantity = `${formatQuantity(Math.round(row.quantity * 100))} ${row.unit ?? "verkocht"}`;
            const revenue = formatEuro(row.revenue);
            return { id: row.id, name: row.name, amount: byQuantity ? row.quantity : row.revenue, value: byQuantity ? quantity : revenue, detail: byQuantity ? revenue : quantity };
          })}
        />
      </RankingControls>
    </Panel>
  );
}

async function CustomersTile() {
  const settings = await getTileSettings("customers");
  const { range, rows } = await getTopCustomers(settings);
  const byCount = settings.measure === "quantity";
  return (
    <Panel title="Beste klanten" hint="Definitieve facturen, exclusief btw">
      <RankingControls tile="customers" measures={{ ...measureLabels, quantity: "Op aantal facturen" }} initial={settings} today={today()}>
        <RankingChart
          label={`Beste klanten, ${formatRange(range)}`}
          tone="purple"
          empty="Geen facturen in deze periode."
          items={rows.map((row) => {
            const count = plural(row.count, "factuur", "facturen");
            const revenue = formatEuro(row.revenue);
            return { id: row.id, name: row.name, amount: byCount ? row.count : row.revenue, value: byCount ? count : revenue, detail: byCount ? revenue : count };
          })}
        />
      </RankingControls>
    </Panel>
  );
}

/** Een nieuwe tegel komt hier en in dashboardTiles in lib/dashboard.ts. */
export const tiles: Record<TileId, () => Promise<React.ReactNode>> = {
  stats: StatsTile,
  attention: AttentionTile,
  quotes: QuotesTile,
  revenue: RevenueTile,
  products: ProductsTile,
  customers: CustomersTile,
};
