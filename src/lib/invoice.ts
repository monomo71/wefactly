import type { PriceBasis } from "@/lib/price";

/** Bedrag van een regel in hele getallen: aantal in honderdsten, exclusief in tienduizendsten, inclusief in centen. */
export type AmountLine = { quantity: number; priceExcl: number; priceIncl: number; priceBasis: PriceBasis; vatRate: number };
export type VatTotal = { rate: number; excl: number; vat: number };
/** Alle bedragen in centen. */
export type InvoiceTotals = { excl: number; vat: number; incl: number; rates: VatTotal[] };

function divideRounded(value: bigint, divisor: bigint) {
  const sign = value < 0n ? -1n : 1n;
  return Number((sign * (value * sign * 2n + divisor)) / (divisor * 2n));
}

/**
 * Telt eerst alles per btw-tarief op en rondt dan pas af. Een prijs die inclusief btw is ingevuld telt inclusief mee,
 * zodat 3 x € 10,00 ook echt € 30,00 wordt.
 */
function rateTotal(lines: AmountLine[], rate: number): VatTotal & { incl: number } {
  const percentage = BigInt(100 + rate);
  // Beide optellingen in honderdmiljoensten van een euro, inclusief btw.
  let sum = 0n;
  for (const line of lines) {
    const quantity = BigInt(line.quantity);
    sum += line.priceBasis === "excl" ? quantity * BigInt(line.priceExcl) * percentage : quantity * BigInt(line.priceIncl) * 10_000n;
  }
  const incl = divideRounded(sum, 1_000_000n);
  const excl = divideRounded(sum, 10_000n * percentage);
  return { rate, excl, vat: incl - excl, incl };
}

export function calculateTotals(lines: AmountLine[]): InvoiceTotals {
  const rates = [...Map.groupBy(lines, (line) => line.vatRate)]
    .sort(([a], [b]) => b - a)
    .map(([rate, items]) => rateTotal(items, rate));
  const sum = (key: "excl" | "vat" | "incl") => rates.reduce((total, item) => total + item[key], 0);
  return { excl: sum("excl"), vat: sum("vat"), incl: sum("incl"), rates: rates.map(({ rate, excl, vat }) => ({ rate, excl, vat })) };
}

/** Regeltotaal exclusief btw, in centen. */
export function lineTotalExcl(line: AmountLine) {
  return rateTotal([line], line.vatRate).excl;
}

type StoredLine = { quantity: string; priceExcl: string; priceIncl: string; priceBasis: PriceBasis; vatRate: number };

/** Zet een regel uit de database om naar hele getallen. */
export function toAmountLine(line: StoredLine): AmountLine {
  return {
    quantity: Math.round(Number(line.quantity) * 100),
    priceExcl: Math.round(Number(line.priceExcl) * 10_000),
    priceIncl: Math.round(Number(line.priceIncl) * 100),
    priceBasis: line.priceBasis,
    vatRate: line.vatRate,
  };
}

type Address = { street: string; zipCode: string; city: string; country: string };
export type InvoiceParties = {
  company: Address & {
    name: string;
    email: string;
    phone: string;
    website: string;
    cocNumber: string;
    vatNumber: string;
    iban: string;
    accountHolder: string;
    logoId: string | null;
  };
  customer: Address & { number: string; name: string; contactName: string; vatNumber: string };
};

export const invoiceStatuses = {
  draft: "Concept",
  open: "Open",
  sent: "Verzonden",
  overdue: "Verlopen",
  paid: "Betaald",
  credited: "Gecrediteerd",
  offset: "Verrekend",
} as const;
export type InvoiceStatus = keyof typeof invoiceStatuses;

type StatusFields = { status: "draft" | "final"; settledBy: "payment" | "credit" | null; dueDate: string; creditsInvoiceId: string | null; mailedOn: string | null };

export function getInvoiceStatus(invoice: StatusFields, today: string): InvoiceStatus {
  if (invoice.status === "draft") return "draft";
  if (invoice.settledBy === "payment") return "paid";
  if (invoice.settledBy === "credit") return invoice.creditsInvoiceId ? "offset" : "credited";
  if (!invoice.creditsInvoiceId && invoice.dueDate < today) return "overdue";
  return invoice.mailedOn ? "sent" : "open";
}
