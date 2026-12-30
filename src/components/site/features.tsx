import type { SiteLink, SitePicture } from "@/lib/website/shared";

import { appPictures } from "./app-pictures";
import { Picture } from "./picture";
import { SiteButton } from "./site-button";

const bands = { orange: "var(--band-orange)", purple: "var(--band-purple)", pink: "var(--band-pink)", blue: "var(--band-blue)" };

export type Feature = { title: React.ReactNode; text: React.ReactNode; picture: keyof typeof appPictures; image?: SitePicture | null; band: keyof typeof bands; isWide?: boolean };
export type FeaturesProps = { anchor?: string; title: React.ReactNode; text: React.ReactNode; items: Feature[]; more: { name: React.ReactNode; text: React.ReactNode }[]; link?: SiteLink };

/** Functies met een beeld van de app op een baan in kleur, en daaronder een lijst met de rest. */
export function Features({ anchor, title, text, items, more, link }: FeaturesProps) {
  return (
    <section id={anchor || undefined} className="site-section">
      <div className="site-shell">
        <h2 className="site-heading site-reveal max-w-[18ch]">{title}</h2>
        <p className="site-lead mt-7 max-w-[38rem] text-muted-foreground">{text}</p>
        <div className="mt-16 grid gap-x-6 gap-y-14 lg:grid-cols-12">
          {items.map((item, index) => {
            const AppPicture = appPictures[item.picture];
            return (
              <article key={index} className={item.isWide ? "lg:col-span-7" : "lg:col-span-5"}>
                <div aria-hidden={item.image ? undefined : true} className="flex min-h-108 items-center justify-center overflow-clip p-6 sm:p-10" style={{ background: bands[item.band] }}>{item.image ? <Picture image={item.image} sizes="(min-width: 64rem) 50vw, 90vw" className="max-h-96 w-auto" /> : <AppPicture />}</div>
                <h3 className="site-subheading mt-7">{item.title}</h3>
                <p className="mt-3 max-w-[34rem] text-lg leading-relaxed text-muted-foreground">{item.text}</p>
              </article>
            );
          })}
        </div>
        {more.length > 0 && <dl className="mt-24 grid gap-x-12 sm:grid-cols-2 lg:grid-cols-3">
          {more.map((item, index) => <div key={index} className="border-t py-6"><dt className="text-lg font-medium">{item.name}</dt><dd className="mt-1.5 leading-relaxed text-muted-foreground">{item.text}</dd></div>)}
        </dl>}
        {link?.label && <SiteButton href={link.href} look="outline" className="mt-12">{link.label}</SiteButton>}
      </div>
    </section>
  );
}
