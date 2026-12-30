import { CheckIcon } from "lucide-react";

import { type Surcharges, type Term, termPrice, terms, wholeEuro } from "@/lib/plan-prices";
import { cn } from "@/lib/utils";

import type { SitePlan } from "./pricing";

export type PlanTableProps = { anchor?: string; title: React.ReactNode; text: React.ReactNode; rows: { name: React.ReactNode }[]; plans: SitePlan[]; surcharges: Surcharges };

/** Onze eigen pakketten naast elkaar. Prijzen en aantallen komen uit Beheer; de lijst eronder zit in elk pakket. */
export function PlanTable({ anchor, title, text, rows, plans, surcharges }: PlanTableProps) {
  const cell = (plan: SitePlan) => cn("border-b px-3 py-4 text-center sm:px-6", plan.yearPrice > 0 && "bg-[#f7eef7]");
  const head = "border-b py-4 pr-4 text-left font-normal";
  return (
    <section id={anchor || undefined} className="site-section">
      <div className="site-shell">
        <h2 className="site-heading site-reveal max-w-[20ch]">{title}</h2>
        <p className="site-lead mt-7 max-w-[38rem] text-muted-foreground">{text}</p>
        <table className="mt-14 w-full border-separate border-spacing-0 text-[0.9375rem] sm:text-lg">
          <caption className="sr-only">Vergelijking van de pakketten</caption>
          <thead>
            <tr>
              <td className="border-b" />
              {plans.map((plan) => <th key={plan.id} scope="col" className={cn(cell(plan), "w-[27%] py-7 font-heading text-2xl font-normal sm:text-4xl", plan.yearPrice > 0 && "border-t-8 border-t-[#c2188f]")}>{plan.name}</th>)}
            </tr>
          </thead>
          <tbody>
            <tr><th scope="row" className={cn(head, "font-medium")}>Facturen per maand</th>{plans.map((plan) => <td key={plan.id} className={cn(cell(plan), "font-medium")}>{plan.invoiceLimit ?? "Onbeperkt"}</td>)}</tr>
            {(Object.keys(terms) as Term[]).map((term) => (
              <tr key={term}><th scope="row" className={head}>Prijs {terms[term].label.toLowerCase()}</th>{plans.map((plan) => <td key={plan.id} className={cn(cell(plan), "tabular-nums")}>{plan.yearPrice > 0 ? wholeEuro(termPrice(plan.yearPrice, term, surcharges)) : "Gratis"}</td>)}</tr>
            ))}
            {rows.map((row, index) => (
              <tr key={index}><th scope="row" className={head}>{row.name}</th>{plans.map((plan) => <td key={plan.id} className={cell(plan)}><CheckIcon role="img" aria-label="Zit erin" className={cn("mx-auto size-5", plan.yearPrice > 0 && "text-[#a01276]")} /></td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
