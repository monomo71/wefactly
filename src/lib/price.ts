/** Rekenen met prijzen in hele getallen, zodat er nooit afrondingsfouten van kommagetallen insluipen. */

export type PriceBasis = "excl" | "incl";
/** Exclusief in tienduizendsten van een euro, inclusief in centen. */
export type Price = { excl: number; incl: number };

const MAX_EUROS = 9_999_999;

/** Leest een Nederlandse prijs als "1.234,56" of "12.50". Geeft tienduizendsten van een euro, of null als het geen prijs is. */
export function parsePrice(input: string, maxDecimals: number): number | null {
  let text = input.replace(/[\s€]/g, "");
  if (text.includes(",")) {
    if (!/^(\d+|\d{1,3}(\.\d{3})+),\d*$/.test(text)) return null;
    text = text.replaceAll(".", "").replace(",", ".");
  } else if (/^[1-9]\d{0,2}(\.\d{3})+$/.test(text)) {
    text = text.replaceAll(".", "");
  }
  const match = /^(\d+)(?:\.(\d*))?$/.exec(text);
  if (!match) return null;
  const decimals = match[2] ?? "";
  if (decimals.length > maxDecimals || Number(match[1]) > MAX_EUROS) return null;
  return Number(match[1]) * 10_000 + Number(decimals.padEnd(4, "0"));
}

export function priceDecimals(basis: PriceBasis) {
  return basis === "excl" ? 4 : 2;
}

/** Berekent beide prijzen vanuit de prijs die is ingevuld. */
export function calculatePrice(input: string, basis: PriceBasis, vatRate: number): Price | null {
  const value = parsePrice(input, priceDecimals(basis));
  if (value === null) return null;
  return basis === "excl"
    ? { excl: value, incl: Math.round((value * (100 + vatRate)) / 10_000) }
    : { excl: Math.round((value * 100) / (100 + vatRate)), incl: value / 100 };
}

/** Voor een invoerveld: minimaal 2 decimalen, meer alleen als dat nodig is. */
export function formatPriceInput(price: Price, field: PriceBasis) {
  if (field === "incl") return (price.incl / 100).toFixed(2).replace(".", ",");
  return (price.excl / 10_000).toFixed(4).replace(/0{1,2}$/, "").replace(".", ",");
}

const currency = new Intl.NumberFormat("nl-NL", { style: "currency", currency: "EUR" });

export function formatEuro(euros: number) {
  return currency.format(euros);
}

/** Leest een aantal als "3", "1,5" of "-2". Geeft honderdsten, of null als het geen aantal is. */
export function parseQuantity(input: string): number | null {
  const text = input.trim().replace("−", "-");
  const value = parsePrice(text.replace(/^-/, ""), 2);
  if (value === null || text.includes("€")) return null;
  return value === 0 ? 0 : (text.startsWith("-") ? -value : value) / 100;
}

const quantityFormat = new Intl.NumberFormat("nl-NL", { maximumFractionDigits: 2, useGrouping: false });

export function formatQuantity(hundredths: number) {
  return quantityFormat.format(hundredths / 100);
}
