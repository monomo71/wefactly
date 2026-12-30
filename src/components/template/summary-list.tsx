import Link from "next/link";

export type SummaryItem = { id: string; title: string; detail: string; value: string; tone?: "default" | "destructive"; /** Maakt de titel een link. */ href?: string; /** Bijvoorbeeld een label naast het bedrag. */ badge?: React.ReactNode };

/** Korte lijst op een overzichtspagina: links wie of wat, rechts het bedrag. */
export function SummaryList({ items, empty }: { items: SummaryItem[]; empty: string }) {
  if (items.length === 0) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <ul className="flex flex-col divide-y">
      {items.map((item) => (
        <li key={item.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3 text-sm first:pt-0 last:pb-0">
          <span className="flex min-w-40 flex-1 flex-col">
            {item.href ? <Link href={item.href} className="truncate font-medium underline-offset-4 hover:underline">{item.title}</Link> : <span className="truncate font-medium">{item.title}</span>}
            <span className={item.tone === "destructive" ? "text-xs text-destructive" : "text-xs text-muted-foreground"}>{item.detail}</span>
          </span>
          <span className="flex shrink-0 items-center gap-4">
            {item.badge}
            <span className="tabular-nums">{item.value}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
