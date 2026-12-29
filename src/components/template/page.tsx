type PageProps = {
  title: string;
  description?: string;
  /** Knoppen rechtsboven, bijvoorbeeld "Nieuwe klant". */
  actions?: React.ReactNode;
  children: React.ReactNode;
};

/** Basis van elke pagina: titel, omschrijving, knoppen rechtsboven en inhoud. */
export function Page({ title, description, actions, children }: PageProps) {
  return (
    <div className="page-gutter flex flex-1 flex-col gap-10 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="type-title">{title}</h1>
          {description && <p className="type-label text-muted-foreground">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
      </div>
      {children}
    </div>
  );
}
