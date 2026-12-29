"use client";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { formatEuro } from "@/lib/price";

export type Bar = { id: string; label: string; fullLabel: string; value: number };

const axisFormat = new Intl.NumberFormat("nl-NL", { maximumFractionDigits: 1 });
const compactFormat = new Intl.NumberFormat("nl-NL", { notation: "compact", maximumFractionDigits: 1 });

/** Ronde stappen voor de as, bijvoorbeeld 0, 500, 1.000. */
function getScale(values: number[]) {
  const max = Math.max(0, ...values);
  const min = Math.min(0, ...values);
  const rough = (max - min || 1) / 4;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((factor) => factor * magnitude).find((candidate) => candidate >= rough) ?? rough;
  const bottom = Math.floor(min / step) * step;
  const count = Math.max(1, Math.ceil((max - bottom) / step));
  return { bottom, top: bottom + count * step, ticks: Array.from({ length: count + 1 }, (_, index) => bottom + index * step) };
}

/** Staafdiagram met bedragen in euro. Elke staaf toont zijn bedrag bij aanwijzen en met het toetsenbord. */
export function BarChart({ label, bars }: { label: string; bars: Bar[] }) {
  const { bottom, top, ticks } = getScale(bars.map((bar) => bar.value));
  const position = (value: number) => ((value - bottom) / (top - bottom)) * 100;
  const format = top >= 10_000 || bottom <= -10_000 ? compactFormat : axisFormat;

  return (
    <figure aria-label={label} className="m-0">
      <div className="flex gap-3">
        <div aria-hidden className="relative h-56 w-12 shrink-0 text-xs text-muted-foreground tabular-nums">
          {ticks.map((tick) => (
            <span key={tick} className="absolute right-0 translate-y-1/2" style={{ bottom: `${position(tick)}%` }}>{format.format(tick)}</span>
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <div className="relative h-56">
            {ticks.map((tick) => (
              <div key={tick} aria-hidden className={tick === 0 ? "absolute inset-x-0 border-t border-foreground" : "absolute inset-x-0 border-t"} style={{ bottom: `${position(tick)}%` }} />
            ))}
            <div className="absolute inset-0 flex">
              {bars.map((bar) => (
                <Tooltip key={bar.id}>
                  <TooltipTrigger
                    render={<button type="button" />}
                    aria-label={`${bar.fullLabel}: ${formatEuro(bar.value)}`}
                    className="group/bar relative h-full flex-1 cursor-default outline-none focus-visible:bg-muted hover:bg-muted/60"
                  >
                    <span
                      aria-hidden
                      className="absolute left-1/2 w-3/5 max-w-6 -translate-x-1/2 bg-foreground group-hover/bar:opacity-80"
                      style={{ bottom: `${position(Math.min(0, bar.value))}%`, height: `${position(Math.abs(bar.value) + bottom)}%` }}
                    />
                  </TooltipTrigger>
                  <TooltipContent>
                    <span className="font-semibold tabular-nums">{formatEuro(bar.value)}</span> {bar.fullLabel}
                  </TooltipContent>
                </Tooltip>
              ))}
            </div>
          </div>
          <div aria-hidden className="mt-2 flex text-xs text-muted-foreground">
            {bars.map((bar) => <span key={bar.id} className="flex min-w-0 flex-1 justify-center max-sm:odd:invisible">{bar.label}</span>)}
          </div>
        </div>
      </div>
    </figure>
  );
}
