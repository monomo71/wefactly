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

export type StepsProps = { anchor?: string; title: React.ReactNode; items: { title: React.ReactNode; text: React.ReactNode; image: SitePicture | null }[] };

/** Uitleg in genummerde stappen, met een schermafbeelding als dat helpt. */
export function Steps({ anchor, title, items }: StepsProps) {
  return (
    <section id={anchor || undefined} className="py-14 lg:py-20">
      <div className="site-shell">
        {title && <h2 className="site-subheading mb-8">{title}</h2>}
        <ol className="max-w-[46rem]">
          {items.map((item, index) => (
            <li key={index} className="grid grid-cols-[3.5rem_1fr] border-t py-7">
              <span aria-hidden className="font-heading text-4xl leading-none text-[#c2188f]">{index + 1}</span>
              <div>
                <p className="text-xl font-medium">{item.title}</p>
                <p className="mt-1.5 text-lg leading-relaxed text-muted-foreground">{item.text}</p>
                {item.image && <Picture image={item.image} sizes="(min-width: 64rem) 40rem, 85vw" className="mt-5 w-full border" />}
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export type TipProps = { title: React.ReactNode; text: React.ReactNode };

/** Een opvallende tip of waarschuwing tussen de tekst. */
export function Tip({ title, text }: TipProps) {
  return (
    <section className="py-8">
      <div className="site-shell">
        <div className="max-w-[46rem] bg-[#f3ecfb] p-7">
          <p className="text-xl font-medium">{title}</p>
          <p className="mt-2 text-lg leading-relaxed">{text}</p>
        </div>
      </div>
    </section>
  );
}
