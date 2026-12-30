type AuthCardProps = { title: string; description: string; children: React.ReactNode; footer?: React.ReactNode; /** Logo of naam in plaats van weFactly. */ brand?: React.ReactNode };

/** Pagina zonder menu, voor inloggen, uitnodigingen en betalen. */
export function AuthCard({ title, description, children, footer, brand }: AuthCardProps) {
  return (
    <main className="flex min-h-svh items-center justify-center bg-muted p-5">
      <div className="flex w-full max-w-md flex-col gap-8 border bg-background p-8 sm:p-10">
        {brand ?? (
          <p className="flex items-center gap-3 text-xl font-bold tracking-tight">
            <span aria-hidden className="size-5 bg-foreground" />
            weFactly
          </p>
        )}
        <div className="flex flex-col gap-2">
          <h1 className="type-title">{title}</h1>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
        {children}
        {footer && <div className="border-t pt-6 text-sm text-muted-foreground [&_a]:text-foreground [&_a]:underline [&_a]:underline-offset-4">{footer}</div>}
      </div>
    </main>
  );
}
