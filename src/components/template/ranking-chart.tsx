import { cn } from "@/lib/utils";

export type RankingItem = { id: string; name: string; detail: string; /** Bepaalt de lengte van de balk. */ amount: number; value: string };

/** Liggende balken, de grootste bovenaan. Naam en waarde staan er altijd bij. */
export function RankingChart({ label, items, tone, empty }: { label: string; items: RankingItem[]; tone: "green" | "purple"; empty: string }) {
  if (items.length === 0) return <p className="text-sm text-muted-foreground">{empty}</p>;
  const most = Math.max(...items.map((item) => item.amount));
  return (
    <ol aria-label={label} className="flex flex-col gap-5">
      {items.map((item) => (
        <li key={item.id} className="flex flex-col gap-1.5 text-sm">
          <span className="flex justify-between gap-4">
            <span className="truncate font-medium">{item.name}</span>
            <span className="shrink-0 tabular-nums">{item.value}</span>
          </span>
          <span aria-hidden className="h-2.5 bg-muted">
            <span className={cn("block h-full", tone === "green" ? "bg-chart-3" : "bg-chart-4")} style={{ width: `${(item.amount / most) * 100}%` }} />
          </span>
          <span className="text-xs text-muted-foreground">{item.detail}</span>
        </li>
      ))}
    </ol>
  );
}
