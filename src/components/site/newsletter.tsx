import { NewsletterForm } from "./newsletter-form";

export type NewsletterProps = { anchor?: string; title: React.ReactNode; text: React.ReactNode; isOpen: boolean };

/** Aanmelden voor de nieuwsbrief, als los blok op een pagina. */
export function Newsletter({ anchor, title, text, isOpen }: NewsletterProps) {
  if (!isOpen) return null;
  return (
    <section id={anchor || undefined} className="site-section bg-muted">
      <div className="site-shell grid items-end gap-x-16 gap-y-10 lg:grid-cols-2">
        <div className="site-reveal">
          <h2 className="site-heading">{title}</h2>
          <p className="site-lead mt-6 max-w-[32rem] text-muted-foreground">{text}</p>
        </div>
        <NewsletterForm />
      </div>
    </section>
  );
}
