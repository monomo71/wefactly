export type Stat = { label: string; value: string | number; hint?: string };

/** Rij met kerncijfers boven een overzicht. Geef alleen echte, berekende cijfers door. */
export function StatTiles({ stats }: { stats: Stat[] }) {
  return (
    <dl className="grid grid-cols-1 gap-px border bg-border sm:grid-cols-[repeat(auto-fit,minmax(12rem,1fr))]">
      {stats.map((stat) => (
        <div key={stat.label} className="flex flex-col gap-2 bg-card p-6">
          <dt className="type-label text-muted-foreground">{stat.label}</dt>
          <dd className="type-title tabular-nums lining-nums">{stat.value}</dd>
          {stat.hint && <dd className="text-xs text-muted-foreground">{stat.hint}</dd>}
        </div>
      ))}
    </dl>
  );
}
