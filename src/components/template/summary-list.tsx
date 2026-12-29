export type SummaryItem = { id: string; title: string; detail: string; value: string; tone?: "default" | "destructive" };

/** Korte lijst op een overzichtspagina: links wie of wat, rechts het bedrag. */
export function SummaryList({ items, empty }: { items: SummaryItem[]; empty: string }) {
  if (items.length === 0) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <ul className="flex flex-col divide-y">
      {items.map((item) => (
        <li key={item.id} className="flex items-center justify-between gap-4 py-3 text-sm first:pt-0 last:pb-0">
          <span className="flex min-w-0 flex-col">
            <span className="truncate font-medium">{item.title}</span>
            <span className={item.tone === "destructive" ? "text-xs text-destructive" : "text-xs text-muted-foreground"}>{item.detail}</span>
          </span>
          <span className="shrink-0 tabular-nums">{item.value}</span>
        </li>
      ))}
    </ul>
  );
}
