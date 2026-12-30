import { CheckIcon } from "lucide-react";

import type { SiteLink, SitePicture } from "@/lib/website/shared";

import { Bands } from "./bands";
import { Picture } from "./picture";
import { SiteButton } from "./site-button";

const at = (seconds: number) => ({ "--at": `${seconds}s` }) as React.CSSProperties;
const delay = (i: number) => ({ "--i": i }) as React.CSSProperties;
const pill = "inline-flex px-3 py-1 text-xs font-medium";

/** Factuur die één keer van concept naar betaald gaat. Een voorbeeld, dus onzichtbaar voor een schermlezer. */
function PaidInvoice() {
  return (
    <div aria-hidden className="w-full max-w-104 bg-white p-6 text-sm text-[#0b0b12] shadow-[0_2rem_5rem_-1.5rem_rgb(11_11_18/0.45)] sm:p-8">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="font-heading text-3xl">Factuur</p>
          <p className="mt-1 text-[#625d59]">FAC-2027-0042</p>
        </div>
        <div className="relative h-7 w-24 text-right">
          <span className="site-step-out absolute top-0 right-0" style={at(2.3)}><span className={`${pill} bg-[#efedec] text-[#5c5753]`}>Concept</span></span>
          <span className="site-step-out absolute top-0 right-0" style={at(3.7)}><span className={`${pill} site-step bg-[#e4eefa] text-[#2b5a8c]`} style={at(2.45)}>Verstuurd</span></span>
          <span className="site-step absolute top-0 right-0" style={at(3.85)}><span className={`${pill} bg-[#e3f3e8] text-[#2a6a42]`}>Betaald</span></span>
        </div>
      </div>
      <p className="mt-7 text-[#625d59]">Aan</p>
      <p className="font-medium">Bakkerij De Vries</p>
      <dl className="mt-7 border-t border-[#dedbda]">
        {[["Ontwerp verpakking", "€ 640,00"], ["Drukwerk, 500 stuks", "€ 215,00"], ["Btw 21%", "€ 179,55"]].map(([name, amount]) => (
          <div key={name} className="flex justify-between gap-4 border-b border-[#dedbda] py-3"><dt>{name}</dt><dd className="tabular-nums">{amount}</dd></div>
        ))}
        <div className="flex items-baseline justify-between gap-4 pt-5"><dt className="font-medium">Totaal</dt><dd className="font-heading text-3xl tabular-nums">€ 1.034,55</dd></div>
      </dl>
      <div className="site-step mt-6 flex items-center gap-3 bg-[#0b0b12] px-4 py-3 text-white" style={at(4.1)}>
        <CheckIcon className="size-5 shrink-0 text-[#2bd0ff]" />
        <span>Betaald via iDEAL, vandaag om 10:42</span>
      </div>
    </div>
  );
}

export type HeroProps = { title: React.ReactNode; text: React.ReactNode; action: SiteLink; secondAction: SiteLink; note: React.ReactNode; image?: SitePicture | null };

export function Hero({ title, text, action, secondAction, note, image }: HeroProps) {
  return (
    <section className="relative overflow-clip">
      <div className="site-shell grid items-center gap-x-10 gap-y-14 pt-14 pb-20 lg:min-h-[calc(100svh-4.5rem)] lg:grid-cols-[1.08fr_1fr] lg:py-16">
        <div className="relative z-10">
          <h1 className="site-display site-rise" style={delay(0)}>{title}</h1>
          <p className="site-lead site-rise mt-8 max-w-[34rem] text-muted-foreground" style={delay(2)}>{text}</p>
          <div className="site-rise mt-10 flex flex-wrap gap-3" style={delay(3)}>
            {action.label && <SiteButton href={action.href}>{action.label}</SiteButton>}
            {secondAction.label && <SiteButton href={secondAction.href} look="outline">{secondAction.label}</SiteButton>}
          </div>
          <p className="site-rise mt-6 text-sm text-muted-foreground" style={delay(4)}>{note}</p>
        </div>
        <div className="relative grid min-h-160 place-items-center lg:min-h-160">
          <Bands className="absolute top-1/2 left-1/2 h-full w-auto max-w-none -translate-x-1/2 -translate-y-1/2 lg:left-[58%] lg:h-[112%]" />
          <div className="site-rise relative flex w-full justify-center lg:justify-start lg:pl-4" style={delay(12)}>{image ? <Picture image={image} sizes="(min-width: 64rem) 40vw, 90vw" className="max-h-144 w-auto shadow-[0_2rem_5rem_-1.5rem_rgb(11_11_18/0.45)]" /> : <PaidInvoice />}</div>
        </div>
      </div>
    </section>
  );
}
