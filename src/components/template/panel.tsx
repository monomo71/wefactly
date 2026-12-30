/** Blok met een kopje en rand, voor grafieken en lijsten op een overzichtspagina. */
export function Panel({ title, hint, action, children }: { title: string; hint?: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col gap-6 border p-6">
      <div data-panel-header className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="type-label">{title}</h2>
          {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
