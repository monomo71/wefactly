import type { Metadata } from "next";
import Link from "next/link";
import { and, asc, eq, gte, isNull, lt, sql, sum } from "drizzle-orm";
import { ChartColumnIcon } from "lucide-react";

import { BarChart } from "@/components/template/bar-chart";
import { EmptyState } from "@/components/template/empty-state";
import { Page } from "@/components/template/page";
import { Panel } from "@/components/template/panel";
import { StatTiles } from "@/components/template/stat-tiles";
import { SummaryList } from "@/components/template/summary-list";
import { Button } from "@/components/ui/button";
import { db } from "@/db";
import { invoice, quote } from "@/db/schema";
import { formatDate, today } from "@/lib/dates";
import { formatEuro } from "@/lib/price";
import { requireOrganization } from "@/lib/session";

export const metadata: Metadata = { title: "Dashboard" };

const LIST_SIZE = 5;
const shortMonth = new Intl.DateTimeFormat("nl-NL", { month: "short", timeZone: "UTC" });
const longMonth = new Intl.DateTimeFormat("nl-NL", { month: "long", year: "numeric", timeZone: "UTC" });

/** De twaalf maanden tot en met deze maand, als "2026-12". */
function lastTwelveMonths(date: string) {
  const [year, month] = date.split("-").map(Number);
  return Array.from({ length: 12 }, (_, index) => new Date(Date.UTC(year, month - 12 + index, 1)).toISOString().slice(0, 7));
}

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

export default async function DashboardPage() {
  const { organization } = await requireOrganization();
  const date = today();
  const months = lastTwelveMonths(date);
  const yearStart = `${date.slice(0, 4)}-01-01`;
  const nextYearStart = `${Number(date.slice(0, 4)) + 1}-01-01`;

  // Alleen definitieve facturen tellen mee. Creditfacturen zijn negatief en gaan er vanzelf af.
  const isFinal = and(eq(invoice.organizationId, organization.id), eq(invoice.status, "final"));
  const isUnsettled = and(isFinal, isNull(invoice.settledOn));
  const isOverdue = and(isUnsettled, isNull(invoice.creditsInvoiceId), lt(invoice.dueDate, date));
  const isWaiting = and(eq(quote.organizationId, organization.id), eq(quote.status, "sent"), gte(quote.validUntil, date));
  const month = sql<string>`to_char(${invoice.invoiceDate}, 'YYYY-MM')`;
  const amount = { total: sum(invoice.totalIncl), count: sql<number>`count(*)::int` };

  const [monthly, [year], [unsettled], [overdue], [waiting], overdueList, waitingList] = await Promise.all([
    db
      .select({ month, total: sum(invoice.totalExcl) })
      .from(invoice)
      .where(and(isFinal, gte(invoice.invoiceDate, `${months[0]}-01`)))
      .groupBy(month),
    db
      .select({ total: sum(invoice.totalExcl) })
      .from(invoice)
      .where(and(isFinal, gte(invoice.invoiceDate, yearStart), lt(invoice.invoiceDate, nextYearStart))),
    db.select(amount).from(invoice).where(isUnsettled),
    db.select(amount).from(invoice).where(isOverdue),
    db.select({ total: sum(quote.totalIncl), count: sql<number>`count(*)::int` }).from(quote).where(isWaiting),
    db.select().from(invoice).where(isOverdue).orderBy(asc(invoice.dueDate)).limit(LIST_SIZE),
    db.select().from(quote).where(isWaiting).orderBy(asc(quote.validUntil)).limit(LIST_SIZE),
  ]);

  const totals = new Map(monthly.map((item) => [item.month, Number(item.total)]));
  const bars = months.map((id) => {
    const day = new Date(`${id}-01T00:00:00Z`);
    return { id, label: shortMonth.format(day).replace(".", ""), fullLabel: longMonth.format(day), value: totals.get(id) ?? 0 };
  });
  const euro = (value: string | null) => formatEuro(Number(value ?? 0));
  const allLink = (href: string, label: string) => (
    <Link href={href} className="text-xs whitespace-nowrap underline underline-offset-4 hover:no-underline">{label}</Link>
  );

  return (
    <Page
      title="Dashboard"
      description={organization.name}
      actions={
        <>
          <Button size="sm" variant="outline" nativeButton={false} render={<Link href="/offertes" />}>Offertes</Button>
          <Button size="sm" nativeButton={false} render={<Link href="/facturen" />}>Facturen</Button>
        </>
      }
    >
      <StatTiles
        stats={[
          { label: `Omzet ${date.slice(0, 4)}`, value: euro(year.total), hint: "Exclusief btw" },
          { label: "Openstaand", value: euro(unsettled.total), hint: "Inclusief btw, na aftrek van credits" },
          { label: "Verlopen", value: euro(overdue.total), hint: plural(overdue.count, "factuur", "facturen") },
          { label: "Lopende offertes", value: euro(waiting.total), hint: plural(waiting.count, "offerte", "offertes") },
        ]}
      />
      <Panel title="Omzet per maand" hint="Definitieve facturen op factuurdatum, exclusief btw">
        {bars.some((bar) => bar.value !== 0) ? (
          <BarChart label="Omzet per maand, laatste twaalf maanden" bars={bars} />
        ) : (
          <EmptyState icon={ChartColumnIcon} title="Nog geen omzet" description="Zodra je een factuur definitief maakt, zie je hem hier." />
        )}
      </Panel>
      <div className="grid gap-10 lg:grid-cols-2">
        <Panel title="Verlopen facturen" hint="Langst verlopen eerst" action={allLink("/facturen", "Alle facturen")}>
          <SummaryList
            empty="Geen verlopen facturen."
            items={overdueList.map((item) => ({
              id: item.id,
              title: item.parties?.customer.name ?? "",
              detail: `${item.number}, vervallen op ${formatDate(item.dueDate)}`,
              value: euro(item.totalIncl),
              tone: "destructive",
            }))}
          />
        </Panel>
        <Panel title="Lopende offertes" hint="Eerst aflopend bovenaan" action={allLink("/offertes", "Alle offertes")}>
          <SummaryList
            empty="Geen lopende offertes."
            items={waitingList.map((item) => ({
              id: item.id,
              title: item.parties?.customer.name ?? "",
              detail: `${item.number}, geldig tot en met ${formatDate(item.validUntil)}`,
              value: euro(item.totalIncl),
            }))}
          />
        </Panel>
      </div>
    </Page>
  );
}
