import Link from "next/link";

import { cn } from "@/lib/utils";
import { type PostCard, POSTS_SLUG } from "@/lib/website/shared";

import { Picture } from "./picture";

export type PostIndexProps = { anchor?: string; title: React.ReactNode; count: "all" | "3"; posts: PostCard[] };

const bands = ["purple", "orange", "blue", "pink"];

/** Blogberichten, het nieuwste bovenaan en groot. */
export function PostIndex({ anchor, title, count, posts }: PostIndexProps) {
  const shown = count === "3" ? posts.slice(0, 3) : posts;
  const isOverview = count !== "3";
  return (
    <section id={anchor || undefined} className={isOverview ? "pb-24 lg:pb-36" : "site-section"}>
      <div className="site-shell">
        {title && <h2 className="site-heading mb-14">{title}</h2>}
        {shown.length === 0 && <p className="site-lead">Er staan nog geen berichten online.</p>}
        <ul className={cn("grid gap-x-6 gap-y-16", isOverview ? "lg:grid-cols-2" : "lg:grid-cols-3")}>
          {shown.map((post, index) => {
            const isBig = isOverview && index === 0;
            return (
              <li key={post.slug} className={cn(isBig && "lg:col-span-2")}>
                <Link href={`/${POSTS_SLUG}/${post.slug}`} className={cn("group outline-offset-8 focus-visible:outline-2", isBig ? "grid items-end gap-x-12 gap-y-7 lg:grid-cols-[1.5fr_1fr]" : "block")}>
                  <PostCover cover={post.cover} band={bands[index % bands.length]} className={isBig ? "aspect-16/10" : "aspect-3/2"} />
                  <span className={cn("block", !isBig && "mt-7")}>
                    <span className="text-muted-foreground">{post.dateLabel}</span>
                    {title ? <h3 className="site-subheading mt-3 underline-offset-4 group-hover:underline">{post.title}</h3> : <h2 className={cn("mt-3 decoration-1 underline-offset-4 group-hover:underline", isBig ? "site-heading" : "site-subheading")}>{post.title}</h2>}
                    <span className="mt-4 block max-w-[36rem] text-lg leading-relaxed text-muted-foreground">{post.summary}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

/** Omslag van een bericht. Zonder eigen afbeelding staan de banen van het logo er. */
export function PostCover({ cover, band, className }: { cover: PostCard["cover"]; band: string; className?: string }) {
  if (cover) return <span className={cn("block overflow-clip bg-muted", className)}><Picture image={cover} sizes="(min-width: 64rem) 60vw, 92vw" className="size-full object-cover" /></span>;
  return (
    <span aria-hidden className={cn("flex items-end justify-center overflow-clip bg-muted px-[12%]", className)}>
      {[band, ...bands.filter((item) => item !== band)].map((item, i) => <span key={item} className="flex-1 [clip-path:polygon(0_0,72%_0,100%_100%,28%_100%)]" style={{ background: `var(--band-${item})`, height: `${[44, 58, 73, 90][i]}%`, marginLeft: i ? "-7%" : 0 }} />)}
    </span>
  );
}
