"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { FilterBar, FilterDate, FilterSelect } from "@/components/template/filter-bar";
import { addMonths, chartLabels, compareLabels, type ConfigurableTile, periodLabels, type Range, type RankingSettings, resolvePeriod, tileSettings, type TrendSettings, unitLabels } from "@/lib/dashboard";
import { cn } from "@/lib/utils";

import { saveTileSettings } from "./actions";

/** Bewaart elke geldige keuze meteen, zodat de tegel de volgende keer hetzelfde laat zien. */
function useTileSettings<Settings extends object>(tile: ConfigurableTile, initial: Settings) {
  const [settings, setSettings] = useState(initial);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function change(patch: Partial<Settings>) {
    const next = { ...settings, ...patch };
    setSettings(next);
    const parsed = tileSettings[tile].schema.safeParse(next);
    setError(parsed.success ? "" : parsed.error.issues[0].message);
    if (!parsed.success) return;
    startTransition(async () => {
      const result = await saveTileSettings(tile, parsed.data);
      if (!result.ok) toast.error(result.message);
    });
  }
  return { settings, change, error, pending };
}

type PeriodProps = { settings: { period: keyof typeof periodLabels; from?: string; to?: string }; today: string; onChange: (patch: { period?: keyof typeof periodLabels } & Partial<Range>) => void };

function PeriodSelect({ settings, today, onChange }: PeriodProps) {
  return (
    <FilterSelect
      label="Periode"
      options={periodLabels}
      value={settings.period}
      // Een eigen periode begint met de datums die je nu al ziet.
      onValueChange={(period) => onChange(period === "custom" ? { period, ...resolvePeriod(settings, today) } : { period })}
    />
  );
}

function PeriodDates({ settings, onChange }: PeriodProps) {
  if (settings.period !== "custom") return null;
  return (
    <>
      <FilterDate label="Van" value={settings.from ?? ""} onValueChange={(from) => onChange({ from })} />
      <FilterDate label="Tot en met" value={settings.to ?? ""} onValueChange={(to) => onChange({ to })} />
    </>
  );
}

function Result({ error, pending, children }: { error: string; pending: boolean; children: React.ReactNode }) {
  return (
    <>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div aria-busy={pending} className={cn("flex flex-col gap-6 transition-opacity", (pending || error) && "opacity-50")}>{children}</div>
    </>
  );
}

type ControlsProps<Settings> = { initial: Settings; today: string; children: React.ReactNode };

export function TrendControls({ initial, today, children }: ControlsProps<TrendSettings>) {
  const { settings, change, error, pending } = useTileSettings("revenue", initial);
  return (
    <>
      <FilterBar>
        <PeriodSelect settings={settings} today={today} onChange={change} />
        <PeriodDates settings={settings} today={today} onChange={change} />
        <FilterSelect label="Verdeling" options={unitLabels} value={settings.unit} onValueChange={(unit) => change({ unit })} />
        <FilterSelect
          label="Vergelijken met"
          options={compareLabels}
          value={settings.compare}
          onValueChange={(compare) => change(compare === "date" ? { compare, compareFrom: addMonths(resolvePeriod(settings, today).from, -12) } : { compare })}
        />
        {settings.compare === "date" && <FilterDate label="Vergelijken vanaf" value={settings.compareFrom ?? ""} onValueChange={(compareFrom) => change({ compareFrom })} />}
        <FilterSelect label="Soort grafiek" options={chartLabels} value={settings.chart} onValueChange={(chart) => change({ chart })} />
      </FilterBar>
      <Result error={error} pending={pending}>{children}</Result>
    </>
  );
}

type RankingControlsProps = ControlsProps<RankingSettings> & { tile: "products" | "customers"; measures: Record<RankingSettings["measure"], string> };

export function RankingControls({ tile, measures, initial, today, children }: RankingControlsProps) {
  const { settings, change, error, pending } = useTileSettings(tile, initial);
  return (
    <>
      <FilterBar>
        <PeriodSelect settings={settings} today={today} onChange={change} />
        <PeriodDates settings={settings} today={today} onChange={change} />
        <FilterSelect label="Volgorde" options={measures} value={settings.measure} onValueChange={(measure) => change({ measure })} />
      </FilterBar>
      <Result error={error} pending={pending}>{children}</Result>
    </>
  );
}
