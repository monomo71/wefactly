export interface KpiTileProps {
  label: string;
  value: string;
  trend?: string;
  trendUp?: boolean;
}

export function KpiTiles({ items }: { items: KpiTileProps[] }) {
  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4 w-full">
      {items.map((item, idx) => (
        <div 
          key={idx} 
          className="bg-card rounded-none border border-border flex flex-col p-6 shadow-[0_2px_8px_rgba(0,0,0,0.04)] transition-all hover:shadow-[0_4px_12px_rgba(0,0,0,0.06)]"
        >
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2">
            {item.label}
          </p>
          <div className="flex items-baseline">
            <span className="text-4xl font-serif text-foreground">
              {item.value}
            </span>
          </div>
          {item.trend && (
            <div className="mt-3 flex items-center text-sm">
              <svg className={`h-3.5 w-3.5 mr-1.5 ${item.trendUp === false ? "text-red-500" : "text-neutral-500"}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
              </svg>
              <span className="text-neutral-500 font-medium text-xs tracking-wide">
                {item.trend}
              </span>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}