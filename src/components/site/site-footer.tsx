import Image from "next/image";
import Link from "next/link";

import type { SiteLink } from "@/lib/website/shared";

export type FooterProps = { statement: React.ReactNode; columns: { title: React.ReactNode; links: SiteLink[] }[]; bottom: React.ReactNode; bottomLinks: SiteLink[] };

/** Onderkant van elke pagina. Links naar een pagina die nog niet online staat, zijn er al uit gehaald. */
export function SiteFooter({ statement, columns, bottom, bottomLinks }: FooterProps) {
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
                {column.links.map((link, i) => <li key={i}><Link href={link.href} className="inline-block py-1.5 text-muted-foreground underline-offset-8 outline-offset-4 transition-colors hover:text-foreground hover:underline focus-visible:outline-2">{link.label}</Link></li>)}
              </ul>
            </div>
          ))}
        </nav>
      </div>
      <div className="site-shell">
        <Image src="/logo/logo-donker.svg" alt="weFactly" width={1039} height={190} unoptimized className="h-auto w-full" />
        <div className="mt-10 flex flex-wrap items-center justify-between gap-x-10 gap-y-3 border-t py-8 text-sm text-muted-foreground">
          <p>{bottom}</p>
          <ul className="flex flex-wrap gap-x-7 gap-y-2">
            {bottomLinks.map((link, i) => <li key={i}><Link href={link.href} className="inline-block py-1 underline-offset-8 outline-offset-4 hover:text-foreground hover:underline focus-visible:outline-2">{link.label}</Link></li>)}
          </ul>
        </div>
      </div>
    </footer>
  );
}
