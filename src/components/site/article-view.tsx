import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";

import { ARTICLES_SLUG, type PostCard, POSTS_SLUG, type SiteData } from "@/lib/website/shared";

import { Feedback } from "./feedback";
import { PostCover } from "./post-index";

export type ArticleInfo = { id: string; kind: "article" | "post"; slug: string; title: string; summary: string; categoryId: string | null; cover: PostCard["cover"]; authorName: string; dateLabel: string; updatedLabel: string };

const back = "inline-flex items-center gap-2 text-muted-foreground underline-offset-8 outline-offset-4 hover:underline focus-visible:outline-2";

/** Kennisbankartikel: de andere artikelen uit de rubriek ernaast, en onderaan de vraag of het hielp. */
function Article({ info, data, children }: { info: ArticleInfo; data: SiteData; children: React.ReactNode }) {
  const category = data.categories.find((item) => item.id === info.categoryId);
  const siblings = category ? data.articles.filter((item) => item.categoryId === category.id) : [];
  return (
    <div className="site-shell grid gap-x-16 gap-y-10 pt-12 pb-24 lg:grid-cols-[1fr_2.6fr] lg:pt-20 lg:pb-36">
      <aside className="lg:sticky lg:top-28 lg:self-start">
        <Link href={`/${ARTICLES_SLUG}`} className={back}><ArrowLeftIcon aria-hidden className="size-4" />Kennisbank</Link>
        {siblings.length > 1 && (
          <nav aria-label={category?.name} className="mt-10 hidden lg:block">
            <p className="font-medium">{category?.name}</p>
            <ul className="mt-4 flex flex-col gap-3">
              {siblings.map((item) => <li key={item.slug}><Link href={`/${ARTICLES_SLUG}/${item.slug}`} aria-current={item.slug === info.slug ? "page" : undefined} className="block border-l-4 border-transparent py-0.5 pl-4 leading-snug text-muted-foreground underline-offset-4 hover:underline aria-[current=page]:border-[#ff2f74] aria-[current=page]:text-foreground">{item.title}</Link></li>)}
            </ul>
          </nav>
        )}
      </aside>
      <article className="min-w-0">
        <h1 className="site-heading">{info.title}</h1>
        <p className="site-lead mt-6 max-w-[42rem] text-muted-foreground">{info.summary}</p>
        <div className="site-article mt-10">{children}</div>
        <Feedback kind="article" id={info.id} className="mt-16 border-t pt-8" />
        {info.updatedLabel && <p className="mt-6 text-muted-foreground">Bijgewerkt op {info.updatedLabel}</p>}
      </article>
    </div>
  );
}

function Post({ info, children }: { info: ArticleInfo; children: React.ReactNode }) {
  return (
    <article className="site-shell pt-12 pb-24 lg:pt-20 lg:pb-36">
      <Link href={`/${POSTS_SLUG}`} className={back}><ArrowLeftIcon aria-hidden className="size-4" />Blog</Link>
      <h1 className="site-display mt-10 max-w-[17ch]">{info.title}</h1>
      <p className="site-lead mt-8 max-w-[42rem] text-muted-foreground">{info.summary}</p>
      <p className="mt-6 text-muted-foreground">{[info.dateLabel, info.authorName].filter(Boolean).join(", door ")}</p>
      <PostCover cover={info.cover} band="purple" className="mt-14 aspect-16/9 lg:aspect-21/9" />
      <div className="site-article mx-auto mt-14 max-w-[46rem]">{children}</div>
    </article>
  );
}

/** Vaste opmaak om de blokken van een artikel of bericht. */
export function ArticleView(props: { info: ArticleInfo; data: SiteData; children: React.ReactNode }) {
  return props.info.kind === "article" ? <Article {...props} /> : <Post {...props} />;
}
