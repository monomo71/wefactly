import Link from "next/link";
import { ArrowRightIcon } from "lucide-react";

import { ARTICLES_SLUG, type SiteData, toSlug } from "@/lib/website/shared";

import { KnowledgeSearch } from "./knowledge-search";

export type KnowledgeIndexProps = { title: React.ReactNode; text: React.ReactNode } & Pick<SiteData, "categories" | "articles" | "search">;

function Item({ href, title, text, label }: { href: string; title: string; text: string; label?: string }) {
  return (
    <li className="border-t">
      <Link href={href} className="group flex items-start justify-between gap-6 py-6 outline-offset-4 focus-visible:outline-2">
        <span>
          {label && <span className="mb-1 block text-sm text-muted-foreground">{label}</span>}
          <span className="text-xl font-medium underline-offset-4 group-hover:underline">{title}</span>
          <span className="mt-1.5 line-clamp-2 max-w-[38rem] text-lg leading-relaxed text-muted-foreground">{text}</span>
        </span>
        <ArrowRightIcon aria-hidden className="mt-1.5 size-5 shrink-0 transition-transform duration-300 group-hover:translate-x-1 motion-reduce:transition-none" />
      </Link>
    </li>
  );
}

/** De kennisbank: zoeken en alle artikelen per rubriek. */
export function KnowledgeIndex({ title, text, categories, articles, search }: KnowledgeIndexProps) {
  const groups = [...categories.filter((item) => item.kind === "article"), { id: null, name: "Overig", description: "" }].map((group) => ({ ...group, items: articles.filter((item) => item.categoryId === group.id) })).filter((group) => group.items.length > 0);
  return (
    <section>
      <KnowledgeSearch path={`/${ARTICLES_SLUG}`} query={search?.query ?? ""} title={title} text={text} />
      <div className="site-shell py-16 lg:py-24">
        <div aria-live="polite">
          {search && (
            <>
              <h2 className="site-subheading">{search.results.length === 0 ? "Niets gevonden" : `${search.results.length} ${search.results.length === 1 ? "resultaat" : "resultaten"}`} voor “{search.query}”</h2>
              {search.results.length === 0 && <p className="mt-4 text-lg text-muted-foreground">Probeer een ander woord, of <Link href="/hulp" className="underline underline-offset-4">stel je vraag aan ons</Link>.</p>}
              <ul className="mt-8 max-w-[56rem] border-b">{search.results.map((item) => <Item key={item.href} href={item.href} title={item.title} text={item.summary} label={item.kind === "article" ? "Artikel" : "Veelgestelde vraag"} />)}</ul>
            </>
          )}
        </div>
        {!search && groups.length === 0 && <p className="site-lead">Er staan nog geen artikelen online.</p>}
        {!search && groups.map((group) => (
          <div key={group.id} id={toSlug(group.name)} className="grid gap-x-16 gap-y-6 py-10 lg:grid-cols-[1fr_1.9fr] lg:py-14">
            <div className="lg:sticky lg:top-28 lg:self-start"><h2 className="site-subheading">{group.name}</h2>{group.description && <p className="mt-3 max-w-[24rem] text-lg leading-relaxed text-muted-foreground">{group.description}</p>}</div>
            <ul className="border-b">{group.items.map((item) => <Item key={item.slug} href={`/${ARTICLES_SLUG}/${item.slug}`} title={item.title} text={item.summary} />)}</ul>
          </div>
        ))}
      </div>
    </section>
  );
}
