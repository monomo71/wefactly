import Image from "next/image";

import type { SiteLink } from "@/lib/website/shared";

import { CookieButton } from "./cookie-notice";
import { NewsletterForm } from "./newsletter-form";
import { PageLink } from "./page-link";

const bottomLink = "inline-block py-1 underline-offset-8 outline-offset-4 hover:text-foreground hover:underline focus-visible:outline-2";

export type FooterProps = { statement: React.ReactNode; columns: { title: React.ReactNode; links: SiteLink[] }[]; bottom: React.ReactNode; bottomLinks: SiteLink[]; /** Zonder titel staat de nieuwsbrief er niet. */ newsletterTitle?: React.ReactNode; newsletterText?: React.ReactNode; isNewsletterOpen: boolean; hasCookieChoice: boolean };

/** Onderkant van elke pagina. Links naar een pagina die nog niet online staat, zijn er al uit gehaald. */
export function SiteFooter({ statement, columns, bottom, bottomLinks, newsletterTitle, newsletterText, isNewsletterOpen, hasCookieChoice }: FooterProps) {
  return (
    <footer className="site-ink overflow-clip">
      <div aria-hidden className="flex h-4 sm:h-6">
        {["orange", "purple", "pink", "blue"].map((band) => <span key={band} className="flex-1" style={{ background: `var(--band-${band})` }} />)}
      </div>
      <div className="site-shell grid gap-x-16 gap-y-14 pt-20 pb-16 lg:grid-cols-[1fr_1.5fr] lg:pt-28">
        <p className="site-heading max-w-[12ch]">{statement}</p>
        <nav aria-label="Onderaan" className="grid grid-cols-2 gap-x-8 gap-y-12 md:grid-cols-[repeat(auto-fit,minmax(9rem,1fr))]">
          {columns.filter((column) => column.links.length > 0).map((column, index) => (
            <div key={index}>
              <h2 className="text-[0.9375rem] font-medium">{column.title}</h2>
              <ul className="mt-5 flex flex-col gap-1">
                {column.links.map((link, i) => <li key={i}><PageLink href={link.href} className="inline-block py-1.5 text-muted-foreground underline-offset-8 outline-offset-4 transition-colors hover:text-foreground hover:underline focus-visible:outline-2">{link.label}</PageLink></li>)}
              </ul>
            </div>
          ))}
        </nav>
      </div>
      {isNewsletterOpen && newsletterTitle && (
        <div className="site-shell">
          <div className="grid items-start gap-x-16 gap-y-8 border-t py-14 lg:grid-cols-[1fr_1.5fr]">
            <div>
              <h2 className="site-subheading">{newsletterTitle}</h2>
              <p className="mt-3 max-w-[28rem] text-muted-foreground">{newsletterText}</p>
            </div>
            <NewsletterForm />
          </div>
        </div>
      )}
      <div className="site-shell">
        <Image src="/logo/logo-donker.svg" alt="weFactly" width={1039} height={190} unoptimized className="h-auto w-full" />
        <div className="mt-10 flex flex-wrap items-center justify-between gap-x-10 gap-y-3 border-t py-8 text-sm text-muted-foreground">
          <p>{bottom}</p>
          <ul className="flex flex-wrap gap-x-7 gap-y-2">
            {bottomLinks.map((link, i) => <li key={i}><PageLink href={link.href} className={bottomLink}>{link.label}</PageLink></li>)}
            {hasCookieChoice && <li><CookieButton className={bottomLink} /></li>}
          </ul>
        </div>
      </div>
    </footer>
  );
}
