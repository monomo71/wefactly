"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { recordCookieChoice } from "@/lib/website/cookie-actions";
import { categories, type Choices, type CookieCategory, inUse, mustAsk, type TrackerKey, trackers, type Trackers } from "@/lib/website/cookies";

import { followVisitor, forgetVisitor, keepChoice } from "./tracking";

const OPEN_EVENT = "wefactly:cookies";
const button = "min-h-12 flex-1 border border-foreground px-5 text-base font-medium whitespace-nowrap transition-colors outline-offset-4 hover:bg-foreground hover:text-background focus-visible:outline-2 focus-visible:outline-ring";

/** Opent de melding opnieuw, zodat iemand zijn keuze net zo makkelijk intrekt als geeft. */
export function CookieButton({ className }: { className?: string }) {
  return <button type="button" className={className} onClick={() => window.dispatchEvent(new Event(OPEN_EVENT))}>Cookies aanpassen</button>;
}

type CookieNoticeProps = { config: Trackers; saved: Choices; /** De pagina met uitleg staat online. */ hasPage: boolean };

/**
 * De cookiemelding. Verschijnt alleen als er in Beheer een dienst is ingevuld die toestemming nodig heeft.
 * Weigeren en toestaan zien er hetzelfde uit, en er laadt niets voordat iemand kiest.
 */
export function CookieNotice({ config, saved, hasPage }: CookieNoticeProps) {
  const id = useId();
  const page = usePathname();
  const heading = useRef<HTMLHeadingElement>(null);
  const [choices, setChoices] = useState(saved);
  const [isOpen, setIsOpen] = useState(() => mustAsk(config, saved));
  const [isDetailed, setIsDetailed] = useState(false);
  const keys = inUse(config);
  const used = [...new Set(keys.map((key) => trackers[key].category))];

  useEffect(() => {
    function open() {
      setIsOpen(true);
      setIsDetailed(true);
      // Pas na het tekenen staat de kop op de pagina.
      requestAnimationFrame(() => heading.current?.focus());
    }
    window.addEventListener(OPEN_EVENT, open);
    return () => window.removeEventListener(OPEN_EVENT, open);
  }, []);

  useEffect(() => followVisitor(config, choices, page), [config, choices, page]);

  function save(isAllowed: (key: TrackerKey) => boolean) {
    const next: Choices = Object.fromEntries(keys.map((key) => [key, isAllowed(key)]));
    const choiceId = crypto.randomUUID();
    keepChoice(choiceId, next);
    const isWithdrawn = keys.some((key) => choices[key] && !next[key]);
    const recorded = recordCookieChoice(choiceId, next).catch(() => {});
    setChoices(next);
    setIsOpen(false);
    setIsDetailed(false);
    // Wat al is geladen, stopt pas echt als de pagina opnieuw begint.
    if (isWithdrawn) void recorded.then(() => forgetVisitor());
  }

  if (!isOpen || keys.length === 0) return null;
  return (
    <section aria-labelledby={`${id}-kop`} className="fixed inset-x-0 bottom-0 z-50 max-h-[85svh] overflow-y-auto border-t border-foreground bg-background text-foreground sm:inset-x-auto sm:right-6 sm:bottom-6 sm:w-[30rem] sm:border">
      <div aria-hidden className="flex h-2">{["orange", "purple", "pink", "blue"].map((band) => <span key={band} className="flex-1" style={{ background: `var(--band-${band})` }} />)}</div>
      <form className="p-6 sm:p-8" onSubmit={(event) => { event.preventDefault(); const data = new FormData(event.currentTarget); save((key) => data.has(trackers[key].category)); }}>
        <h2 ref={heading} tabIndex={-1} id={`${id}-kop`} className="site-subheading outline-none">Mogen we cookies gebruiken?</h2>
        <p className="mt-3 text-base text-muted-foreground">
          We gebruiken graag cookies van {[...new Set(keys.map((key) => trackers[key].company))].join(" en ")}. {used.map((category) => categories[category].text).join(" ")} Je kunt je keuze altijd aanpassen, onderaan elke pagina.
          {hasPage && <> <Link href="/cookies" className="text-foreground underline underline-offset-4">Lees meer over cookies</Link></>}
        </p>
        {isDetailed && (
          <div className="mt-6 border-t">
            {used.map((category) => <Choice key={category} category={category} isAllowed={keys.some((key) => trackers[key].category === category && choices[key] === true)} names={keys.filter((key) => trackers[key].category === category).map((key) => trackers[key].name)} />)}
          </div>
        )}
        <div className="mt-6 flex flex-wrap gap-3">
          <button type="button" className={button} onClick={() => save(() => false)}>Weigeren</button>
          <button type="button" className={button} onClick={() => save(() => true)}>Toestaan</button>
          {/* Met een eigen key, anders wordt de aangeklikte knop tijdens de klik een verzendknop. */}
          {isDetailed ? <button key="save" type="submit" className={button}>Keuze opslaan</button> : <button key="choose" type="button" className={button} onClick={() => setIsDetailed(true)}>Zelf kiezen</button>}
        </div>
      </form>
    </section>
  );
}

function Choice({ category, isAllowed, names }: { category: CookieCategory; isAllowed: boolean; names: string[] }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-6 border-b py-4">
      <span><span className="block font-medium">{categories[category].title}</span><span className="block text-sm text-muted-foreground">{names.join(", ")}</span></span>
      <input type="checkbox" name={category} defaultChecked={isAllowed} className="size-6 shrink-0 accent-foreground outline-offset-4 focus-visible:outline-2 focus-visible:outline-ring" />
    </label>
  );
}
