"use client";

import { useState } from "react";

import { type Surcharges, type Term, termPrice, terms, wholeEuro as euro } from "@/lib/plan-prices";
import { cn } from "@/lib/utils";
import type { SiteLink } from "@/lib/website/shared";

import { SiteButton } from "./site-button";

export type SitePlan = { id: string; name: string; description: string; yearPrice: number; invoiceLimit: number | null };
export type PricingProps = { anchor?: string; title: React.ReactNode; text: React.ReactNode; note: React.ReactNode; link?: SiteLink; plans: SitePlan[]; surcharges: Surcharges };

/** Prijzen uit Beheer, Pakketten. Alleen wat daar openbaar is. */
export function Pricing({ anchor, title, text, note, link, plans, surcharges }: PricingProps) {
  const [term, setTerm] = useState<Term>("year");
  return (
    <section id={anchor || undefined} className="site-ink site-section">
      <div className="site-shell">
        <div className="flex flex-wrap items-end justify-between gap-10">
          <div>
            <h2 className="site-heading site-reveal max-w-[15ch]">{title}</h2>
            <p className="site-lead mt-7 max-w-[36rem] text-muted-foreground">{text}</p>
          </div>
          <fieldset className="flex border">
            <legend className="sr-only">Hoe wil je betalen?</legend>
            {(Object.keys(terms) as Term[]).map((key) => (
              <label key={key} className={cn("flex min-h-12 cursor-pointer items-center px-5 text-[0.9375rem] transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring", term === key ? "bg-foreground text-background" : "hover:bg-muted")}>
                <input type="radio" name="betaaltermijn" checked={term === key} onChange={() => setTerm(key)} className="sr-only" />{terms[key].label}
              </label>
            ))}
          </fieldset>
        </div>
        <ul className="mt-16 grid gap-6 lg:grid-cols-2">
          {plans.map((plan) => {
            const isPaid = plan.yearPrice > 0;
            return (
              <li key={plan.id} className={cn("flex flex-col p-8 sm:p-12", isPaid ? "text-white" : "border")} style={isPaid ? { background: "linear-gradient(165deg, #c2188f, #6a12b8 70%)" } : undefined}>
                <h3 className="text-xl font-medium">{plan.name}</h3>
                <p className="mt-8 flex flex-wrap items-baseline gap-x-4 gap-y-1" aria-live="polite">
                  <span className="font-heading text-[clamp(4rem,8vw,7.5rem)] leading-none tracking-tight tabular-nums">{euro(termPrice(plan.yearPrice, term, surcharges))}</span>
                  <span className="text-lg">{isPaid ? `per ${terms[term].unit}` : "voor altijd"}</span>
                </p>
                <p className="mt-8 text-xl font-medium">{plan.invoiceLimit === null ? "Onbeperkt facturen" : `${plan.invoiceLimit} facturen per maand`}</p>
                <p className={cn("mt-2 mb-10 text-lg leading-relaxed", !isPaid && "text-muted-foreground")}>{plan.description}</p>
                <SiteButton href="/registreren" look={isPaid ? "solid" : "outline"} className={cn("mt-auto self-start", isPaid && "bg-white text-[#0b0b12] hover:bg-white/90")}>{isPaid ? `Kies ${plan.name}` : "Begin gratis"}</SiteButton>
              </li>
            );
          })}
        </ul>
        <div className="mt-8 flex flex-wrap items-center justify-between gap-x-10 gap-y-6">
          <p className="text-muted-foreground">{note}</p>
          {link?.label && <SiteButton href={link.href} look="outline">{link.label}</SiteButton>}
        </div>
      </div>
    </section>
  );
}
