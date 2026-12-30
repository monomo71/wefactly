import "server-only";

import { z } from "zod";

/** Mollie, versie 2 van de Payments API: https://docs.mollie.com/reference/create-payment */

const API_URL = process.env.MOLLIE_API_URL ?? "https://api.mollie.com";

/** Een fout met een melding die de gebruiker mag lezen. */
export class PaymentError extends Error {}

export const isMollieKey = (key: string) => /^(test|live)_[A-Za-z0-9]{20,}$/.test(key);
export const isMollieTestKey = (key: string) => key.startsWith("test_");

const money = z.object({ value: z.string().regex(/^\d+\.\d{2}$/), currency: z.literal("EUR") });
const paymentSchema = z.object({
  id: z.string().min(1),
  status: z.string(),
  amount: money,
  amountRefunded: money.nullish(),
  amountChargedBack: money.nullish(),
  paidAt: z.string().nullish(),
  _links: z.object({ checkout: z.object({ href: z.url({ protocol: /^https?$/ }) }).nullish() }),
});

export type ProviderPayment = {
  id: string;
  status: "open" | "paid" | "failed";
  /** Alle bedragen in centen. */
  amount: number;
  returned: number;
  paidAt: Date | null;
  checkoutUrl: string | null;
};

const cents = (value: { value: string } | null | undefined) => (value ? Math.round(Number(value.value) * 100) : 0);

async function request(key: string, path: string, body?: unknown): Promise<unknown> {
  const response = await fetch(`${API_URL}/v2/${path}`, {
    method: body ? "POST" : "GET",
    headers: { authorization: `Bearer ${key}`, ...(body ? { "content-type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  }).catch(() => {
    throw new PaymentError("Mollie is nu niet bereikbaar. Probeer het later opnieuw.");
  });
  const data: unknown = await response.json().catch(() => null);
  if (response.ok) return data;
  const detail = z.object({ detail: z.string() }).safeParse(data).data?.detail ?? "";
  console.error("Mollie gaf een fout:", response.status, detail);
  if (response.status === 401) throw new PaymentError("Mollie accepteert deze API-sleutel niet. Kopieer hem opnieuw uit je Mollie-dashboard.");
  if (response.status >= 500 || response.status === 429) throw new PaymentError("Mollie is nu niet bereikbaar. Probeer het later opnieuw.");
  throw new PaymentError(`Mollie weigert dit${detail ? `: ${detail}` : "."}`);
}

function toPayment(data: unknown): ProviderPayment {
  const parsed = paymentSchema.safeParse(data);
  if (!parsed.success) throw new PaymentError("Mollie gaf een onverwacht antwoord.");
  const { id, status, amount, amountRefunded, amountChargedBack, paidAt, _links } = parsed.data;
  return {
    id,
    status: status === "paid" ? "paid" : ["canceled", "expired", "failed"].includes(status) ? "failed" : "open",
    amount: cents(amount),
    returned: cents(amountRefunded) + cents(amountChargedBack),
    paidAt: paidAt ? new Date(paidAt) : null,
    checkoutUrl: _links.checkout?.href ?? null,
  };
}

/** Controleert de sleutel en geeft de betaalmethoden die aanstaan. */
export async function getMollieMethods(key: string) {
  const parsed = z.object({ _embedded: z.object({ methods: z.array(z.object({ description: z.string() })) }) }).safeParse(await request(key, "methods"));
  if (!parsed.success) throw new PaymentError("Mollie gaf een onverwacht antwoord.");
  return parsed.data._embedded.methods.map((method) => method.description);
}

export async function createMolliePayment(key: string, payment: { amount: number; description: string; redirectUrl: string; webhookUrl: string | undefined; metadata: Record<string, string> }) {
  const { amount, ...rest } = payment;
  return toPayment(await request(key, "payments", { ...rest, amount: { currency: "EUR", value: (amount / 100).toFixed(2) }, locale: "nl_NL" }));
}

export async function getMolliePayment(key: string, id: string) {
  return toPayment(await request(key, `payments/${encodeURIComponent(id)}`));
}
