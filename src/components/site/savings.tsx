"use client";

import { useId, useState } from "react";

const euro = (value: number) => `€ ${value.toLocaleString("nl-NL")}`;

export type SavingsProps = { anchor?: string; title: React.ReactNode; text: React.ReactNode; /** In hele euro's, exclusief btw. Komt uit Pakketten. */ yearPrice: number };

/** Rekenhulp: wat je nu per maand betaalt tegenover de prijs van weFactly per jaar. */
export function Savings({ anchor, title, text, yearPrice }: SavingsProps) {
  const id = useId();
  const [monthly, setMonthly] = useState(12);
  const yearly = monthly * 12;
  const saving = Math.max(0, yearly - yearPrice);
  return (
    <section id={anchor || undefined} className="site-ink site-section">
      <div className="site-shell grid gap-x-16 gap-y-14 lg:grid-cols-2">
        <div>
          <h2 className="site-heading site-reveal">{title}</h2>
          <p className="site-lead mt-7 max-w-[34rem] text-muted-foreground">{text}</p>
        </div>
        <div className="self-end">
          <label htmlFor={id} className="flex items-baseline justify-between gap-6 text-lg">
            Wat betaal je nu per maand?
            <output htmlFor={id} className="font-heading text-4xl tabular-nums">{euro(monthly)}</output>
          </label>
          <input id={id} type="range" min={2} max={40} value={monthly} onChange={(event) => setMonthly(Number(event.target.value))} aria-valuetext={`${monthly} euro per maand`} className="site-range mt-3" />
          <dl className="mt-10 flex flex-col gap-6">
            {[{ name: "Nu, per jaar", value: yearly, fill: "#4a4a59" }, { name: "weFactly, per jaar", value: yearPrice, fill: "var(--band-orange)" }].map((bar) => (
              <div key={bar.name}>
                <dt className="mb-2 flex justify-between text-muted-foreground">{bar.name}</dt>
                <dd className="flex items-center gap-4">
                  <span aria-hidden className="h-11 min-w-1.5 transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${(bar.value / 480) * 78}%`, background: bar.fill }} />
                  <span className="text-lg tabular-nums">{euro(bar.value)}</span>
                </dd>
              </div>
            ))}
          </dl>
          <p className="mt-10 border-t pt-7 text-muted-foreground">Dat scheelt je <strong className="site-heading block font-normal text-foreground tabular-nums">{euro(saving)} per jaar</strong></p>
          <p className="mt-3 text-sm text-muted-foreground">Bedragen exclusief btw. weFactly bij betaling per jaar.</p>
        </div>
      </div>
    </section>
  );
}
