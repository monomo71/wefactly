import { PlusIcon } from "lucide-react";

export type QuestionsProps = { anchor?: string; title: React.ReactNode; items: { question: React.ReactNode; answer: React.ReactNode }[] };

/** Veelgestelde vragen. Werkt zonder JavaScript en alle antwoorden staan in de pagina, ook voor zoekmachines. */
export function Questions({ anchor, title, items }: QuestionsProps) {
  return (
    <section id={anchor || undefined} className="site-section">
      <div className="site-shell grid gap-x-16 gap-y-12 lg:grid-cols-[1fr_1.5fr]">
        <h2 className="site-heading site-reveal lg:sticky lg:top-32 lg:self-start">{title}</h2>
        <div className="border-b">
          {items.map((item, index) => (
            <details key={index} className="group border-t">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-6 text-xl font-medium outline-offset-2 focus-visible:outline-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
                {item.question}<PlusIcon aria-hidden className="size-6 shrink-0 transition-transform duration-300 group-open:rotate-45 motion-reduce:transition-none" />
              </summary>
              <p className="max-w-[42rem] pb-8 text-lg leading-relaxed text-muted-foreground">{item.answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
