import { cn } from "@/lib/utils";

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

function MailText() {
  const word = "bg-[#eee8f8] px-1.5 py-0.5 font-medium text-[#62479a]";
  return (
    <div className={cn(card, "mx-auto w-full max-w-112")}>
      <div className="h-2.5" style={{ background: "var(--band-orange)" }} />
      <div className="p-6 text-base leading-loose">
        <p className="font-heading text-2xl">Studio Noord</p>
        <p className="mt-5">Hoi <span className={word}>[naam]</span>,</p>
        <p>Bedankt voor de fijne samenwerking. In de bijlage zit factuur <span className={word}>[nummer]</span> van <span className={word}>[bedrag]</span>.</p>
        <p className="mt-3">Groetjes,<br />Sanne</p>
      </div>
    </div>
  );
}

function CustomerCard() {
  return (
    <div className={cn(card, "mx-auto w-full max-w-88 p-6")}>
      <p className="font-heading text-2xl">Bakkerij De Vries</p>
      <p className="mt-1 text-[#625d59]">Zakelijk, vaste klanten</p>
      <ul className="mt-5">
        {[["PV", "Petra de Vries", "Eigenaar"], ["JB", "Joost Bakker", "Administratie"]].map(([initials, name, job]) => (
          <li key={name} className="flex items-center gap-4 border-t border-[#dedbda] py-3.5"><span className="flex size-10 items-center justify-center rounded-full bg-[#e4eefa] text-xs font-semibold text-[#2b5a8c]">{initials}</span><span><span className="block text-base font-medium">{name}</span><span className="text-[#625d59]">{job}</span></span></li>
        ))}
      </ul>
      <p className="bg-[#f3f1f1] p-4 leading-relaxed">Belt liever dan dat ze mailt.</p>
    </div>
  );
}

function TeamList() {
  return (
    <ul className={cn(card, "mx-auto w-full max-w-104 px-6 py-3")}>
      {[["SN", "Sanne", "Eigenaar", "#fde8dc", "#8a3f14"], ["MK", "Mo", "Beheerder", "#eee8f8", "#62479a"], ["LT", "Lotte", "Medewerker", "#e3f3e8", "#2a6a42"]].map(([initials, name, role, background, color]) => (
        <li key={name} className="flex items-center gap-4 border-b border-[#dedbda] py-4 last:border-0"><span className="flex size-11 items-center justify-center rounded-full text-xs font-semibold" style={{ background, color }}>{initials}</span><span className="flex-1 text-base font-medium">{name}</span><span className="px-3 py-1 text-xs font-medium" style={{ background, color }}>{role}</span></li>
      ))}
    </ul>
  );
}

function Download() {
  return (
    <div className={cn(card, "mx-auto w-full max-w-112 p-6")}>
      <p className="font-heading text-2xl">Je administratie van 2027</p>
      <ul className="mt-5">
        {[["Overzicht", "Excel"], ["Klanten, producten en facturen", "CSV"], ["Alle facturen en offertes", "PDF"]].map(([name, kind]) => (
          <li key={name} className="flex items-center justify-between gap-4 border-t border-[#dedbda] py-4 text-base">{name}<span className="bg-[#efedec] px-3 py-1 text-xs font-medium text-[#5c5753]">{kind}</span></li>
        ))}
      </ul>
      <p className="mt-2 bg-[#0b0b12] py-3.5 text-center text-xs font-semibold tracking-widest text-white uppercase">Downloaden</p>
    </div>
  );
}

/** Beelden van de app voor het blok Functies. Voorbeelden, dus onzichtbaar voor een schermlezer. */
export const appPictures = { quote: QuoteToInvoice, pay: PayMail, reminders: Reminders, revenue: Revenue, mail: MailText, customer: CustomerCard, team: TeamList, download: Download };
