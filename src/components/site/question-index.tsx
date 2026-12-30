"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { PlusIcon } from "lucide-react";

import { type SiteCategory, type SiteQuestionItem, toSlug } from "@/lib/website/shared";

import { Feedback } from "./feedback";
import { SearchHero } from "./search-hero";

export type QuestionIndexProps = { title: React.ReactNode; text: React.ReactNode; categories: SiteCategory[]; questions: SiteQuestionItem[] };

const words = (text: string) => text.toLowerCase().split(/\s+/).filter(Boolean);

/** Alle veelgestelde vragen per rubriek. Zoeken verbergt wat niet past; alles staat al in de pagina. */
export function QuestionIndex({ title, text, categories, questions }: QuestionIndexProps) {
  const [query, setQuery] = useState("");
  const list = useRef<HTMLDivElement>(null);
  const terms = words(query);
  const shown = questions.filter((item) => terms.every((term) => `${item.question} ${item.answer}`.toLowerCase().includes(term)));
  const groups = [...categories.filter((item) => item.kind === "question"), { id: null, name: "Overig" }].map((group) => ({ ...group, items: shown.filter((item) => item.categoryId === group.id) })).filter((group) => group.items.length > 0);

  // Wie via een link bij één vraag uitkomt, ziet het antwoord meteen.
  useEffect(() => {
    function open() {
      const target = window.location.hash.startsWith("#vraag-") && list.current?.querySelector(`[id="${CSS.escape(window.location.hash.slice(1))}"]`);
      if (target instanceof HTMLDetailsElement) {
        target.open = true;
        target.scrollIntoView();
      }
    }
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, []);

  return (
    <section>
      <SearchHero title={title} text={text} label="Zoek in alle vragen" value={query} onChange={(event) => setQuery(event.target.value)} />
      <div ref={list} className="site-shell grid gap-x-16 gap-y-12 py-16 lg:grid-cols-[1fr_2.4fr] lg:py-24">
        <nav aria-label="Rubrieken" className="lg:sticky lg:top-28 lg:self-start">
          <ul className="flex flex-wrap gap-x-6 gap-y-3 text-lg lg:flex-col">
            {groups.map((group) => <li key={group.id}><a href={`#${toSlug(group.name)}`} className="underline-offset-8 outline-offset-4 hover:underline focus-visible:outline-2">{group.name}</a></li>)}
          </ul>
        </nav>
        <div>
          <p role="status" className={terms.length ? "mb-10 text-lg text-muted-foreground" : "sr-only"}>{terms.length > 0 && (shown.length ? `${shown.length} ${shown.length === 1 ? "vraag" : "vragen"} gevonden` : "Niets gevonden. Probeer een ander woord.")}</p>
          {questions.length === 0 && <p className="site-lead">Er staan nog geen vragen online.</p>}
          {groups.map((group) => (
            <div key={group.id} id={toSlug(group.name)} className="not-last:mb-20">
              <h2 className="site-subheading mb-8">{group.name}</h2>
              <div className="border-b">
                {group.items.map((item) => (
                  <details key={item.id} id={`vraag-${item.id}`} className="group border-t">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-6 text-xl font-medium outline-offset-2 focus-visible:outline-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
                      <h3>{item.question}</h3><PlusIcon aria-hidden className="size-6 shrink-0 transition-transform duration-300 group-open:rotate-45 motion-reduce:transition-none" />
                    </summary>
                    <p className="max-w-[42rem] text-lg leading-relaxed whitespace-pre-line text-muted-foreground">{item.answer}</p>
                    {item.more.label && <p className="mt-4 text-lg"><Link href={item.more.href} aria-label={`Lees meer over: ${item.question}`} className="underline underline-offset-4">{item.more.label}</Link></p>}
                    <Feedback kind="question" id={item.id} className="mt-6 pb-8" />
                  </details>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
