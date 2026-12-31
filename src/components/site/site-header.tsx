"use client";

import { useState } from "react";
import Image from "next/image";
import { MenuIcon, XIcon } from "lucide-react";

import type { SiteLink } from "@/lib/website/shared";

import { PageLink } from "./page-link";

export type HeaderProps = { links: SiteLink[]; login: SiteLink; action: SiteLink };

/** Bovenbalk van de website. Blijft staan bij het scrollen. */
export function SiteHeader({ links, login, action }: HeaderProps) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur-sm" onKeyDown={(event) => event.key === "Escape" && setIsOpen(false)}>
      <div className="site-shell flex h-18 items-center gap-8">
        <PageLink href="/" className="mr-auto outline-offset-4 focus-visible:outline-2">
          <Image src="/logo/logo-licht.svg" alt="weFactly" width={1039} height={190} unoptimized loading="eager" className="h-7 w-auto" />
        </PageLink>
        <nav aria-label="Hoofdmenu" className="hidden gap-7 lg:flex">
          {links.map((link, i) => <PageLink key={i} href={link.href} className="text-[0.9375rem] underline-offset-8 outline-offset-4 hover:underline focus-visible:outline-2">{link.label}</PageLink>)}
        </nav>
        <PageLink href={login.href} className="hidden text-[0.9375rem] underline-offset-8 outline-offset-4 hover:underline focus-visible:outline-2 sm:block">{login.label}</PageLink>
        <PageLink href={action.href} className="hidden min-h-11 items-center bg-foreground px-5 text-[0.9375rem] font-medium text-background outline-offset-4 transition-colors hover:bg-foreground/85 focus-visible:outline-2 sm:inline-flex">{action.label}</PageLink>
        <button type="button" aria-expanded={isOpen} aria-controls="site-menu" aria-label={isOpen ? "Menu sluiten" : "Menu openen"} onClick={() => setIsOpen(!isOpen)} className="-mr-3 grid size-11 place-items-center lg:hidden">
          {isOpen ? <XIcon className="size-6" /> : <MenuIcon className="size-6" />}
        </button>
      </div>
      <nav id="site-menu" aria-label="Menu" hidden={!isOpen} className="border-t lg:hidden">
        <ul className="site-shell py-4">
          {[...links, login, action].map((link, i) => (
            <li key={i} className="border-b last:border-0"><PageLink href={link.href} onClick={() => setIsOpen(false)} className="site-subheading block py-4">{link.label}</PageLink></li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
