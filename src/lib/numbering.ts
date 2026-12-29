export const sequenceKinds = ["customer", "product", "quote", "invoice"] as const;
export type SequenceKind = (typeof sequenceKinds)[number];
export type SequenceFormat = { prefix: string; includeYear: boolean; digits: number; nextNumber: number };

export const defaultSequences: Record<SequenceKind, SequenceFormat> = {
  customer: { prefix: "KLT-", includeYear: false, digits: 4, nextNumber: 1 },
  product: { prefix: "PRD-", includeYear: false, digits: 4, nextNumber: 1 },
  quote: { prefix: "OFF-", includeYear: true, digits: 4, nextNumber: 1 },
  invoice: { prefix: "FAC-", includeYear: true, digits: 4, nextNumber: 1 },
};

export function currentYear() {
  return Number(new Intl.DateTimeFormat("en", { year: "numeric", timeZone: "Europe/Amsterdam" }).format(new Date()));
}

export function formatNumber(format: Omit<SequenceFormat, "nextNumber">, year: number, value: number) {
  return `${format.prefix}${format.includeYear ? `${year}-` : ""}${String(value).padStart(format.digits, "0")}`;
}
