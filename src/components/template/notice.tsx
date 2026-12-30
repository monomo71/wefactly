/** Belangrijke mededeling boven de inhoud van een pagina. */
export function Notice({ title, children, action }: { title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div role="status" className="flex flex-wrap items-center justify-between gap-4 border border-destructive p-4 text-sm">
      <div className="flex max-w-3xl flex-col gap-1">
        <p className="font-medium">{title}</p>
        <div className="wrap-anywhere whitespace-pre-line">{children}</div>
      </div>
      {action}
    </div>
  );
}
