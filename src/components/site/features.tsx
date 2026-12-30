import { cn } from "@/lib/utils";
import type { SitePicture } from "@/lib/website/shared";

import { Picture } from "./picture";

const card = "bg-white text-sm text-[#0b0b12] shadow-[0_1.5rem_3.5rem_-1.25rem_rgb(11_11_18/0.5)]";

function QuoteToInvoice() {
  return (
    <div className="relative mx-auto h-72 w-full max-w-112">
      <div className={cn(card, "absolute top-0 left-0 w-[62%] p-5")}>
        <p className="font-heading text-xl">Offerte</p><p className="text-[#625d59]">OFF-2027-0018</p>
        <p className="mt-6 flex justify-between border-t border-[#dedbda] pt-3">Website <span className="tabular-nums">€ 1.850,00</span></p>
        <span className="mt-5 inline-flex bg-[#e3f3e8] px-3 py-1 text-xs font-medium text-[#2a6a42]">Geaccepteerd</span>
      </div>
      <div className={cn(card, "site-drift absolute right-0 bottom-0 w-[66%] p-5")}>
        <p className="font-heading text-xl">Factuur</p><p className="text-[#625d59]">FAC-2027-0043</p>
        <p className="mt-6 flex justify-between border-t border-[#dedbda] pt-3">Website <span className="tabular-nums">€ 1.850,00</span></p>
        <p className="mt-5 bg-[#0b0b12] py-3 text-center text-xs font-semibold tracking-widest text-white uppercase">Versturen</p>
      </div>
    </div>
  );
}

function PayMail() {
  const pattern = "111111100101111111100000101101000001101110100011011101101110101101011101101110101001011101100000100110000001111111101010111111000000001100000000101101110010110101011010001101001110110011101010110101000100110100101100110110010111000000001011010011111111100101101010100000101100101100101110100110111011101110101001010010101110101111001101100000101010110010111111101101011101";
  return (
    <div className={cn(card, "mx-auto w-full max-w-88 p-6")}>
      <p className="text-[#625d59]">Van Studio Noord</p>
      <p className="mt-1 text-base font-medium">Uw factuur FAC-2027-0042</p>
      <div className="mt-5 flex items-center gap-5 border-t border-[#dedbda] pt-5">
        <svg viewBox="0 0 19 19" className="size-26 shrink-0" shapeRendering="crispEdges">{[...pattern].map((bit, i) => bit === "1" && <rect key={i} x={i % 19} y={Math.floor(i / 19)} width="1.02" height="1.02" />)}</svg>
        <p className="leading-relaxed text-[#625d59]">Scan met je telefoon of betaal met de knop.</p>
      </div>
      <p className="mt-5 bg-[#0b0b12] py-3.5 text-center text-xs font-semibold tracking-widest text-white uppercase">Betaal € 1.034,55</p>
    </div>
  );
}

function Reminders() {
  return (
    <ol className="mx-auto flex w-full max-w-88 flex-col gap-3">
      {[["1e herinnering", "3 dagen te laat", 0], ["2e herinnering", "10 dagen te laat", 6], ["1e aanmaning", "17 dagen te laat", 12]].map(([name, when, shift]) => (
        <li key={name} className={cn(card, "site-reveal flex items-center justify-between gap-4 p-5")} style={{ marginLeft: `${shift}%` }}><span className="text-base font-medium">{name}</span><span className="text-[#625d59]">{when}</span></li>
      ))}
    </ol>
  );
}

function Revenue() {
  return (
    <div className={cn(card, "mx-auto w-full max-w-136 p-6 sm:p-7")}>
      <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-[#625d59]">Omzet dit jaar</p><p className="mt-1 font-heading text-4xl whitespace-nowrap tabular-nums">€ 48.260</p></div><p className="bg-[#e3f3e8] px-3 py-1 text-xs font-medium text-[#2a6a42]">12% meer dan vorig jaar</p></div>
      <div className="mt-8 flex h-40 items-end gap-2">
        {[42, 55, 48, 66, 61, 78, 52, 44, 73, 88, 81, 100].map((height, i) => <span key={i} className="site-grow flex-1 bg-[#2f8bff]" style={{ height: `${height}%`, opacity: i === 11 ? 1 : 0.38 }} />)}
      </div>
      <div className="mt-2 flex justify-between text-xs text-[#625d59]"><span>Januari</span><span>December</span></div>
    </div>
  );
}

const pictures = { quote: QuoteToInvoice, pay: PayMail, reminders: Reminders, revenue: Revenue };
const bands = { orange: "var(--band-orange)", purple: "var(--band-purple)", pink: "var(--band-pink)", blue: "var(--band-blue)" };

export type Feature = { title: React.ReactNode; text: React.ReactNode; picture: keyof typeof pictures; image?: SitePicture | null; band: keyof typeof bands; isWide?: boolean };
export type FeaturesProps = { anchor?: string; title: React.ReactNode; text: React.ReactNode; items: Feature[]; more: { name: React.ReactNode; text: React.ReactNode }[] };

/** Functies met een beeld van de app op een baan in kleur, en daaronder een lijst met de rest. */
export function Features({ anchor, title, text, items, more }: FeaturesProps) {
  return (
    <section id={anchor || undefined} className="site-section">
      <div className="site-shell">
        <h2 className="site-heading site-reveal max-w-[18ch]">{title}</h2>
        <p className="site-lead mt-7 max-w-[38rem] text-muted-foreground">{text}</p>
        <div className="mt-16 grid gap-x-6 gap-y-14 lg:grid-cols-12">
          {items.map((item, index) => {
            const AppPicture = pictures[item.picture];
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
      </div>
    </section>
  );
}
