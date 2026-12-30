import { formatDate } from "@/lib/dates";

/** Hoeveel facturen een bedrijf deze maand nog definitief kan maken. */
export type InvoiceQuota = {
  planName: string;
  limit: number;
  used: number;
  isReached: boolean;
  /** De eerste dag van de volgende maand. */
  resetsOn: string;
};

export const countInvoices = (total: number) => `${total} ${total === 1 ? "factuur" : "facturen"}`;

export const quotaReached = ({ limit, resetsOn }: InvoiceQuota) =>
  `Je pakket heeft ${countInvoices(limit)} per maand en die zijn op. Kies een ander pakket bij Instellingen > Pakket, of wacht tot ${formatDate(resetsOn, "long")}.`;
