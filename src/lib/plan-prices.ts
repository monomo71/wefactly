/** Rekenen met pakketten. Alles in centen, exclusief btw. */

export const terms = {
  year: { label: "Per jaar", unit: "jaar", payments: 1 },
  quarter: { label: "Per kwartaal", unit: "kwartaal", payments: 4 },
  month: { label: "Per maand", unit: "maand", payments: 12 },
} as const;
export type Term = keyof typeof terms;

export type Surcharges = { quarterPercent: number; quarterCosts: number; monthPercent: number; monthCosts: number };

/** Bedrag van één betaling. Per jaar is de gewone prijs; anders komen er een percentage en de kosten van de betaalprovider bij. */
export function termPrice(yearPrice: number, term: Term, surcharges: Surcharges) {
  if (term === "year" || yearPrice === 0) return Math.round(yearPrice / terms[term].payments);
  const [percent, costs] = term === "quarter" ? [surcharges.quarterPercent, surcharges.quarterCosts] : [surcharges.monthPercent, surcharges.monthCosts];
  return Math.round((yearPrice * (100 + percent)) / (100 * terms[term].payments)) + costs;
}

/** Centen als tekst voor een invoerveld. */
export const centsInput = (cents: number) => (cents / 100).toFixed(2).replace(".", ",");

/** Bedrag voor de website: zonder centen als die er niet zijn. */
export const wholeEuro = (cents: number) => `€\u00a0${(cents / 100).toLocaleString("nl-NL", { minimumFractionDigits: cents % 100 ? 2 : 0 })}`;
