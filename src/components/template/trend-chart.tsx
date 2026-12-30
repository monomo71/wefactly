"use client";

import { useState } from "react";

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { formatEuro } from "@/lib/price";
import { cn } from "@/lib/utils";

export type ChartPoint = { id: string; label: string; fullLabel: string; value: number; /** Bedrag en naam van de periode waarmee wordt vergeleken. */ compare?: { value: number; label: string } };

const axisFormat = new Intl.NumberFormat("nl-NL", { maximumFractionDigits: 1 });
const compactFormat = new Intl.NumberFormat("nl-NL", { notation: "compact", maximumFractionDigits: 1 });
const MAX_LABELS = 12;
const MAX_DOTS = 31;

const countFormat = new Intl.NumberFormat("nl-NL");
type Unit = "euro" | "count";
const formatters: Record<Unit, (value: number) => string> = { euro: formatEuro, count: (value) => countFormat.format(value) };

/** Ronde stappen voor de as, bijvoorbeeld 0, 500, 1.000. Aantallen krijgen alleen hele stappen. */
function getScale(values: number[], unit: Unit) {
  const max = Math.max(0, ...values);
  const min = Math.min(0, ...values);
  const rough = Math.max((max - min || 1) / 4, unit === "count" ? 1 : 0);
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step = (unit === "count" ? [1, 2, 5, 10] : [1, 2, 2.5, 5, 10]).map((factor) => factor * magnitude).find((candidate) => candidate >= rough) ?? rough;
  const bottom = Math.floor(min / step) * step;
  const count = Math.max(1, Math.ceil((max - bottom) / step));
  return { bottom, top: bottom + count * step, ticks: Array.from({ length: count + 1 }, (_, index) => bottom + index * step) };
}

type TrendChartProps = { label: string; kind: "bar" | "line" | "table"; points: ChartPoint[]; /** Bedragen in euro, of aantallen. */ unit?: Unit };

/**
 * Bedragen of aantallen over de tijd, als staven, lijn of tabel. Een tweede reeks staat ernaast in een andere kleur.
 * Elk punt toont zijn waarde bij aanwijzen. Met het toetsenbord loop je met de pijltjes door de grafiek.
 */
export function TrendChart({ label, kind, points, unit = "euro" }: TrendChartProps) {
  const formatValue = formatters[unit];
  const [current, setCurrent] = useState(0);
  const hasCompare = points.some((point) => point.compare);
  if (kind === "table") return <TrendTable label={label} points={points} hasCompare={hasCompare} unit={unit} />;

  const { bottom, top, ticks } = getScale(points.flatMap((point) => [point.value, point.compare?.value ?? 0]), unit);
  const position = (value: number) => ((value - bottom) / (top - bottom)) * 100;
  const format = top >= 10_000 || bottom <= -10_000 ? compactFormat : axisFormat;
  const labelStep = Math.ceil(points.length / MAX_LABELS);
  const focusable = Math.min(current, points.length - 1);
  const series = [
    ...(hasCompare ? [{ id: "compare", fill: "bg-chart-2", stroke: "stroke-chart-2", valueOf: (point: ChartPoint) => point.compare?.value ?? 0 }] : []),
    { id: "value", fill: "bg-chart-1", stroke: "stroke-chart-1", valueOf: (point: ChartPoint) => point.value },
  ];

  function onKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    const next = { ArrowRight: focusable + 1, ArrowLeft: focusable - 1, Home: 0, End: points.length - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    const index = Math.max(0, Math.min(points.length - 1, next));
    setCurrent(index);
    event.currentTarget.querySelectorAll("button")[index]?.focus();
  }

  return (
    <figure aria-label={label} className="@container m-0">
      <div className="flex gap-3">
        <div aria-hidden className="relative h-56 w-12 shrink-0 text-xs text-muted-foreground tabular-nums">
          {ticks.map((tick) => (
            <span key={tick} className="absolute right-0 translate-y-1/2" style={{ bottom: `${position(tick)}%` }}>{format.format(tick)}</span>
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <div className="relative h-56">
            {ticks.map((tick) => (
              <div key={tick} aria-hidden className={tick === 0 ? "absolute inset-x-0 border-t border-input" : "absolute inset-x-0 border-t"} style={{ bottom: `${position(tick)}%` }} />
            ))}
            {kind === "line" && (
              <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 z-1 size-full overflow-visible">
                {series.map((item) => (
                  <polyline
                    key={item.id}
                    points={points.map((point, index) => `${((index + 0.5) / points.length) * 100},${100 - position(item.valueOf(point))}`).join(" ")}
                    fill="none"
                    className={item.stroke}
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                  />
                ))}
              </svg>
            )}
            <div className="absolute inset-0 flex" onKeyDown={onKeyDown}>
              {points.map((point, index) => (
                <Tooltip key={point.id}>
                  <TooltipTrigger
                    render={<button type="button" />}
                    tabIndex={index === focusable ? 0 : -1}
                    onFocus={() => setCurrent(index)}
                    aria-label={[`${point.fullLabel}: ${formatValue(point.value)}`, point.compare && `${point.compare.label}: ${formatValue(point.compare.value)}`].filter(Boolean).join(", ")}
                    className="group/point relative h-full min-w-0 flex-1 cursor-default outline-none hover:bg-muted/60 focus-visible:bg-muted"
                  >
                    {kind === "bar" ? (
                      <span aria-hidden className="absolute inset-y-0 left-1/2 flex w-3/4 -translate-x-1/2 justify-center gap-0.5">
                        {/* De vergelijking staat links: eerst toen, dan nu. */}
                        {series.map((item) => {
                          const value = item.valueOf(point);
                          return (
                            <span key={item.id} className="relative h-full max-w-6 min-w-0 flex-1">
                              <span className={cn("absolute inset-x-0", item.fill)} style={{ bottom: `${position(Math.min(0, value))}%`, height: `${(Math.abs(value) / (top - bottom)) * 100}%` }} />
                            </span>
                          );
                        })}
                      </span>
                    ) : (
                      series.map((item) => (
                        <span
                          key={item.id}
                          aria-hidden
                          className={cn(
                            "absolute left-1/2 z-2 size-2 -translate-x-1/2 translate-y-1/2 rounded-full ring-2 ring-background group-hover/point:opacity-100 group-focus-visible/point:opacity-100",
                            item.fill,
                            points.length > MAX_DOTS && "opacity-0",
                          )}
                          style={{ bottom: `${position(item.valueOf(point))}%` }}
                        />
                      ))
                    )}
                  </TooltipTrigger>
                  <TooltipContent className="max-w-none whitespace-nowrap">
                    <span className="flex flex-col gap-1">
                      <span className="flex justify-between gap-4"><span>{point.fullLabel}</span><span className="font-semibold tabular-nums">{formatValue(point.value)}</span></span>
                      {point.compare && <span className="flex justify-between gap-4"><span>{point.compare.label}</span><span className="font-semibold tabular-nums">{formatValue(point.compare.value)}</span></span>}
                    </span>
                  </TooltipContent>
                </Tooltip>
              ))}
            </div>
          </div>
          <div aria-hidden className="mt-2 flex h-4 text-xs whitespace-nowrap text-muted-foreground">
            {points.map((point, index) => (
              <span key={point.id} className={cn("flex min-w-0 flex-1 justify-center", (index / labelStep) % 2 === 1 && "@max-lg:invisible")}>
                {index % labelStep === 0 && <span className="shrink-0">{point.label}</span>}
              </span>
            ))}
          </div>
        </div>
      </div>
    </figure>
  );
}

function TrendTable({ label, points, hasCompare, unit }: { label: string; points: ChartPoint[]; hasCompare: boolean; unit: Unit }) {
  const formatValue = formatters[unit];
  const valueLabel = unit === "euro" ? "Omzet" : "Aantal";
  return (
    <div role="region" aria-label={label} tabIndex={0} className="max-h-80 overflow-y-auto outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Periode</TableHead>
            <TableHead className="text-right">{valueLabel}</TableHead>
            {hasCompare && <TableHead>Vergeleken met</TableHead>}
            {hasCompare && <TableHead className="text-right">{valueLabel}</TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {points.map((point) => (
            <TableRow key={point.id}>
              <TableCell>{point.fullLabel}</TableCell>
              <TableCell className="text-right tabular-nums">{formatValue(point.value)}</TableCell>
              {hasCompare && <TableCell>{point.compare?.label}</TableCell>}
              {hasCompare && <TableCell className="text-right tabular-nums">{formatValue(point.compare?.value ?? 0)}</TableCell>}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

type LegendProps = { items: { series: 1 | 2; label: string; value: string }[]; children?: React.ReactNode };

/** Totaal per reeks met de kleur ervoor. Ernaast is plaats voor het verschil. */
export function TrendLegend({ items, children }: LegendProps) {
  return (
    <div className="flex flex-wrap items-end gap-x-10 gap-y-4">
      {items.map((item) => (
        <div key={item.series} className="flex flex-col gap-1">
          <span className="flex items-center gap-2 text-xs text-muted-foreground">
            <span aria-hidden className={cn("size-2.5 shrink-0 rounded-full", item.series === 1 ? "bg-chart-1" : "bg-chart-2")} />
            {item.label}
          </span>
          <span className="text-xl font-semibold">{item.value}</span>
        </div>
      ))}
      {children}
    </div>
  );
}
