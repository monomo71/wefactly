"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { MenuIcon, XIcon } from "lucide-react";

export type SiteLink = { label: string; href: string };

/** Bovenbalk van de website. Blijft staan bij het scrollen. */
export function SiteHeader({ links }: { links: SiteLink[] }) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur-sm" onKeyDown={(event) => event.key === "Escape" && setIsOpen(false)}>
      <div className="site-shell flex h-18 items-center gap-8">
        <Link href="#top" className="mr-auto outline-offset-4 focus-visible:outline-2">
          <Image src="/logo/logo-licht.svg" alt="weFactly, naar het begin" width={1039} height={190} unoptimized loading="eager" className="h-7 w-auto" />
        </Link>
        <nav aria-label="Hoofdmenu" className="hidden gap-7 lg:flex">
          {links.map((link) => <Link key={link.href} href={link.href} className="text-[0.9375rem] underline-offset-8 outline-offset-4 hover:underline focus-visible:outline-2">{link.label}</Link>)}
        </nav>
        <Link href="/inloggen" className="hidden text-[0.9375rem] underline-offset-8 outline-offset-4 hover:underline focus-visible:outline-2 sm:block">Inloggen</Link>
        <Link href="/registreren" className="hidden min-h-11 items-center bg-foreground px-5 text-[0.9375rem] font-medium text-background outline-offset-4 transition-colors hover:bg-foreground/85 focus-visible:outline-2 sm:inline-flex">Begin gratis</Link>
        <button type="button" aria-expanded={isOpen} aria-controls="site-menu" aria-label={isOpen ? "Menu sluiten" : "Menu openen"} onClick={() => setIsOpen(!isOpen)} className="-mr-3 grid size-11 place-items-center lg:hidden">
          {isOpen ? <XIcon className="size-6" /> : <MenuIcon className="size-6" />}
        </button>
      </div>
      <nav id="site-menu" aria-label="Menu" hidden={!isOpen} className="border-t lg:hidden">
        <ul className="site-shell py-4">
          {[...links, { label: "Inloggen", href: "/inloggen" }, { label: "Begin gratis", href: "/registreren" }].map((link) => (
            <li key={link.href} className="border-b last:border-0"><Link href={link.href} onClick={() => setIsOpen(false)} className="site-subheading block py-4">{link.label}</Link></li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
