import type { SiteLink } from "@/lib/website/shared";

import { SiteButton } from "./site-button";

export type ClosingProps = { anchor?: string; title: React.ReactNode; text: React.ReactNode; action: SiteLink };

/** Laatste oproep, met de vier banen als oplopende vlakken. */
export function Closing({ anchor, title, text, action }: ClosingProps) {
  return (
    <section id={anchor || undefined} className="site-section overflow-clip border-t">
      <div className="site-shell grid items-end gap-12 lg:grid-cols-[1.4fr_1fr]">
        <div>
          <h2 className="site-display site-reveal">{title}</h2>
          <p className="site-lead mt-8 max-w-[32rem] text-muted-foreground">{text}</p>
          {action.label && <SiteButton href={action.href} className="mt-10">{action.label}</SiteButton>}
        </div>
        <div aria-hidden className="hidden h-96 gap-0 lg:flex">
          {["orange", "purple", "pink", "blue"].map((band, i) => <span key={band} className="site-grow flex-1 [clip-path:polygon(0_0,72%_0,100%_100%,28%_100%)]" style={{ background: `var(--band-${band})`, height: `${55 + i * 15}%`, alignSelf: "end", marginLeft: i ? "-8%" : 0 }} />)}
        </div>
      </div>
    </section>
  );
}
