import { cn } from "@/lib/utils";
import type { SiteLink, SitePicture } from "@/lib/website/shared";

import { Picture } from "./picture";
import { SiteButton } from "./site-button";

export type Surface = "white" | "grey" | "ink";
const surfaces: Record<Surface, string> = { white: "", grey: "bg-muted", ink: "site-ink" };

export type PageTitleProps = { title: React.ReactNode; text: React.ReactNode };

/** Bovenkant van een gewone pagina, zonder beeld. */
export function PageTitle({ title, text }: PageTitleProps) {
  return (
    <section className="site-shell pt-16 pb-14 lg:pt-28 lg:pb-20">
      <h1 className="site-display max-w-[14ch]">{title}</h1>
      <p className="site-lead mt-8 max-w-[38rem] text-muted-foreground">{text}</p>
    </section>
  );
}

export type RichTextProps = { anchor?: string; body: React.ReactNode; surface: Surface };

/** Vrije tekst met tussenkoppen, lijsten en links. */
export function RichText({ anchor, body, surface }: RichTextProps) {
  return (
    <section id={anchor || undefined} className={cn("py-14 lg:py-20", surfaces[surface])}>
      <div className="site-shell"><div className="site-prose">{body}</div></div>
    </section>
  );
}

export type ImageTextProps = { anchor?: string; title: React.ReactNode; body: React.ReactNode; action: SiteLink; image: SitePicture | null; imageSide: "left" | "right"; surface: Surface };

/** Tekst met een afbeelding ernaast. */
export function ImageText({ anchor, title, body, action, image, imageSide, surface }: ImageTextProps) {
  return (
    <section id={anchor || undefined} className={cn("site-section", surfaces[surface])}>
      <div className="site-shell grid items-center gap-x-16 gap-y-12 lg:grid-cols-2">
        <div>
          <h2 className="site-heading site-reveal">{title}</h2>
          <div className="site-prose mt-7">{body}</div>
          {action.label && <SiteButton href={action.href} className="mt-10">{action.label}</SiteButton>}
        </div>
        <div className={cn(imageSide === "left" && "lg:order-first")}>
          {image ? <Picture image={image} sizes="(min-width: 64rem) 45vw, 92vw" className="w-full" /> : <div aria-hidden className="aspect-4/3" style={{ background: "var(--band-blue)" }} />}
        </div>
      </div>
    </section>
  );
}

export type ImageBlockProps = { image: SitePicture | null; caption: React.ReactNode; width: "page" | "full" };

/** Eén grote afbeelding. */
export function ImageBlock({ image, caption, width }: ImageBlockProps) {
  return (
    <figure className={cn("py-10", width === "page" && "site-shell")}>
      {image ? <Picture image={image} sizes="100vw" className="w-full" /> : <div aria-hidden className="aspect-21/9" style={{ background: "var(--band-orange)" }} />}
      {caption && <figcaption className={cn("mt-4 text-sm text-muted-foreground", width === "full" && "site-shell")}>{caption}</figcaption>}
    </figure>
  );
}
