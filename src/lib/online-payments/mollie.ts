import "server-only";

import { z } from "zod";

/** Mollie, versie 2 van de Payments API: https://docs.mollie.com/reference/create-payment */

const API_URL = process.env.MOLLIE_API_URL ?? "https://api.mollie.com";

/** Een fout met een melding die de gebruiker mag lezen. `isRefused`: Mollie wil dit niet, dus opnieuw proberen helpt niet. */
export class PaymentError extends Error {
  constructor(
    message: string,
    readonly isRefused = false,
  ) {
    super(message);
  }
}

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
  metadata: z.unknown().optional(),
  _links: z.object({ checkout: z.object({ href: z.url({ protocol: /^https?$/ }) }).nullish() }),
});

export type ProviderPayment = {
  id: string;
  status: "open" | "paid" | "failed";
  /** Alle bedragen in centen. */
  amount: number;
  returned: number;
  /** Het deel van `returned` dat de klant zelf heeft teruggeboekt. */
  chargedBack: number;
  paidAt: Date | null;
  checkoutUrl: string | null;
  metadata: unknown;
};

const cents = (value: { value: string } | null | undefined) => (value ? Math.round(Number(value.value) * 100) : 0);

type RequestOptions = { method?: "DELETE"; idempotencyKey?: string };

async function request(key: string, path: string, body?: unknown, { method, idempotencyKey }: RequestOptions = {}): Promise<unknown> {
  const response = await fetch(`${API_URL}/v2/${path}`, {
    method: method ?? (body ? "POST" : "GET"),
    headers: { authorization: `Bearer ${key}`, ...(body ? { "content-type": "application/json" } : {}), ...(idempotencyKey ? { "idempotency-key": idempotencyKey } : {}) },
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
  throw new PaymentError(`Mollie weigert dit${detail ? `: ${detail}` : "."}`, response.status !== 403);
}

function toPayment(data: unknown): ProviderPayment {
  const parsed = paymentSchema.safeParse(data);
  if (!parsed.success) throw new PaymentError("Mollie gaf een onverwacht antwoord.");
  const { id, status, amount, amountRefunded, amountChargedBack, paidAt, metadata, _links } = parsed.data;
  return {
    id,
    status: status === "paid" ? "paid" : ["canceled", "expired", "failed"].includes(status) ? "failed" : "open",
    amount: cents(amount),
    returned: cents(amountRefunded) + cents(amountChargedBack),
    chargedBack: cents(amountChargedBack),
    paidAt: paidAt ? new Date(paidAt) : null,
    checkoutUrl: _links.checkout?.href ?? null,
    metadata,
  };
}

type MollieMethod = { id: string; description: string };

/** Controleert de sleutel en geeft de betaalmethoden die aanstaan. "first" en "recurring" gaan over betalen met een machtiging. */
async function listMethods(key: string, sequenceType?: "first" | "recurring"): Promise<MollieMethod[]> {
  const data = await request(key, `methods${sequenceType ? `?sequenceType=${sequenceType}` : ""}`);
  const parsed = z.object({ _embedded: z.object({ methods: z.array(z.object({ id: z.string(), description: z.string() })) }) }).safeParse(data);
  if (!parsed.success) throw new PaymentError("Mollie gaf een onverwacht antwoord.");
  return parsed.data._embedded.methods;
}

export const getMollieMethods = async (key: string) => (await listMethods(key)).map((method) => method.description);

/** Of de eerste betaling een machtiging kan geven en er daarna automatisch kan worden afgeschreven. */
export async function getMollieRecurring(key: string) {
  const [first, recurring] = await Promise.all([listMethods(key, "first"), listMethods(key, "recurring")]);
  return { first: first.map((method) => method.description), canCollect: recurring.some((method) => method.id === "directdebit") };
}

type NewPayment = { amount: number; description: string; webhookUrl: string | undefined; metadata: Record<string, string> };
type Purpose =
  | { redirectUrl: string }
  /** Eerste betaling: de klant betaalt zelf en geeft daarmee een machtiging. */
  | { redirectUrl: string; customerId: string; sequenceType: "first" }
  /** Automatische afschrijving met die machtiging. */
  | { customerId: string; mandateId: string; sequenceType: "recurring" };

export async function createMolliePayment(key: string, payment: NewPayment & Purpose, idempotencyKey?: string) {
  const { amount, ...rest } = payment;
  return toPayment(await request(key, "payments", { ...rest, amount: { currency: "EUR", value: (amount / 100).toFixed(2) }, ...("redirectUrl" in payment ? { locale: "nl_NL" } : {}) }, { idempotencyKey }));
}

export async function getMolliePayment(key: string, id: string) {
  return toPayment(await request(key, `payments/${encodeURIComponent(id)}`));
}

const customerPath = (id: string) => `customers/${encodeURIComponent(id)}`;

export async function createMollieCustomer(key: string, customer: { name: string; email: string }) {
  const parsed = z.object({ id: z.string().min(1) }).safeParse(await request(key, "customers", customer));
  if (!parsed.success) throw new PaymentError("Mollie gaf een onverwacht antwoord.");
  return parsed.data.id;
}

/** De laatste betalingen van een klant, om te zien of er voor een periode al is afgeschreven. */
export async function listMollieCustomerPayments(key: string, customerId: string) {
  const parsed = z.object({ _embedded: z.object({ payments: z.array(z.unknown()) }) }).safeParse(await request(key, `${customerPath(customerId)}/payments?limit=50`));
  if (!parsed.success) throw new PaymentError("Mollie gaf een onverwacht antwoord.");
  return parsed.data._embedded.payments.map(toPayment);
}

/** De machtiging waarmee mag worden afgeschreven. "pending" als Mollie hem nog verwerkt. */
export async function findMollieMandate(key: string, customerId: string) {
  const schema = z.object({ _embedded: z.object({ mandates: z.array(z.object({ id: z.string(), status: z.string() })) }) });
  const parsed = schema.safeParse(await request(key, `${customerPath(customerId)}/mandates`));
  if (!parsed.success) throw new PaymentError("Mollie gaf een onverwacht antwoord.");
  const { mandates } = parsed.data._embedded;
  return mandates.find((item) => item.status === "valid") ?? mandates.find((item) => item.status === "pending") ?? null;
}

export async function revokeMollieMandate(key: string, customerId: string, mandateId: string) {
  await request(key, `${customerPath(customerId)}/mandates/${encodeURIComponent(mandateId)}`, undefined, { method: "DELETE" });
}
