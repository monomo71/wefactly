import Image from "next/image";
import Link from "next/link";

import { SiteButton } from "./site-button";
import type { SiteLink } from "./site-header";

/** Laatste oproep: de vier banen als grote vlakken met de tekst eronder. */
export function Closing({ title, text, action }: { title: string; text: string; action: SiteLink }) {
  return (
    <section className="site-section overflow-clip border-t">
      <div className="site-shell grid items-end gap-12 lg:grid-cols-[1.4fr_1fr]">
        <div>
          <h2 className="site-display site-reveal">{title}</h2>
          <p className="site-lead mt-8 max-w-[32rem] text-muted-foreground">{text}</p>
          <SiteButton href={action.href} className="mt-10">{action.label}</SiteButton>
        </div>
        <div aria-hidden className="hidden h-96 gap-0 lg:flex">
          {["orange", "purple", "pink", "blue"].map((band, i) => <span key={band} className="site-grow flex-1 [clip-path:polygon(0_0,72%_0,100%_100%,28%_100%)]" style={{ background: `var(--band-${band})`, height: `${55 + i * 15}%`, alignSelf: "end", marginLeft: i ? "-8%" : 0 }} />)}
        </div>
      </div>
    </section>
  );
}

export function SiteFooter({ links }: { links: SiteLink[] }) {
  return (
    <footer className="site-ink">
      <div className="site-shell flex flex-wrap items-center justify-between gap-x-12 gap-y-8 py-14">
        <Image src="/logo/logo-donker.svg" alt="weFactly" width={1039} height={190} unoptimized className="h-8 w-auto" />
        <nav aria-label="Onderaan" className="flex flex-wrap gap-x-7 gap-y-3">
          {links.map((link) => <Link key={link.href} href={link.href} className="py-1 text-muted-foreground underline-offset-8 hover:text-foreground hover:underline">{link.label}</Link>)}
        </nav>
      </div>
    </footer>
  );
}
