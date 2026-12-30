import "server-only";

import { and, eq } from "drizzle-orm";

import { db } from "@/db";
import { customer, invoice, invoiceLine, invoicePayment, notification, plan, type subscription, type subscriptionPayment } from "@/db/schema";
import { addDays, formatDate, today } from "@/lib/dates";
import { getCurrentParties, totalColumns } from "@/lib/document-data";
import { calculateTotals } from "@/lib/invoice";
import { missingOfCompany, missingOfCustomer, numberInvoice } from "@/lib/invoice-finalize";
import { composeDocument, deliverDocument, getRecipient, loadDocument } from "@/lib/mail/documents";
import { toEuros, updateSettlement } from "@/lib/payments";
import { terms } from "@/lib/plan-prices";
import { getOwners } from "@/lib/restrictions";
import { getSettings, takeNextNumber } from "@/lib/settings";

/** De factuur voor een betaald pakket, in het eigen bedrijf van de eigenaar van weFactly. */

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Organization = { id: string; name: string };
type Payment = typeof subscriptionPayment.$inferSelect;

/** Bedrag inclusief btw in centen, op dezelfde manier berekend als op de factuur. */
export const inclVat = (excl: number, vatRate: number) => calculateTotals([toLine(excl, vatRate)]).incl;
const toLine = (excl: number, vatRate: number) => ({ quantity: 100, priceExcl: excl * 100, priceIncl: Math.round((excl * (100 + vatRate)) / 100), priceBasis: "excl" as const, vatRate });

/** Zoekt het bedrijf op als klant, of maakt het aan. De gegevens zijn die van het bedrijf zelf, dus die gaan elke keer mee. */
async function ensureCustomer(tx: Transaction, seller: Organization, buyer: Organization, customerId: string | null) {
  const [settings, owners] = await Promise.all([getSettings(buyer, tx), getOwners(buyer.id, tx)]);
  const { street, zipCode, city, country, cocNumber, vatNumber, phone, mobile, website } = settings;
  const values = { name: settings.companyName || buyer.name, email: settings.email || (owners[0]?.email ?? ""), street, zipCode, city, country, cocNumber, vatNumber, phone, mobile, website };
  if (customerId) {
    const updated = await tx
      .update(customer)
      .set(values)
      .where(and(eq(customer.id, customerId), eq(customer.organizationId, seller.id)))
      .returning({ id: customer.id });
    if (updated.length > 0) return customerId;
  }
  const number = await takeNextNumber(tx, seller.id, "customer", async (candidate) => {
    const [taken] = await tx.select({ id: customer.id }).from(customer).where(and(eq(customer.organizationId, seller.id), eq(customer.number, candidate)));
    return Boolean(taken);
  });
  // Een pakket wordt vooraf betaald, dus gewone herinneringen horen er niet bij.
  const [created] = await tx.insert(customer).values({ ...values, organizationId: seller.id, number, kind: "business", autoReminders: false }).returning({ id: customer.id });
  return created.id;
}

/**
 * Maakt de factuur meteen definitief en zet hem op betaald, ook bij een testbetaling.
 * Alleen als er gegevens ontbreken blijft het een concept: de betaling is dan wel binnen, maar de factuur moet met de hand worden afgemaakt.
 */
export async function createPlanInvoice(tx: Transaction, seller: Organization, buyer: Organization, owner: typeof subscription.$inferSelect, payment: Payment, period: { start: string; end: string }, paidOn: string) {
  const customerId = await ensureCustomer(tx, seller, buyer, owner.customerId);
  const [[bought], { paymentTermDays }] = await Promise.all([tx.select({ name: plan.name }).from(plan).where(eq(plan.id, payment.planId)), getSettings(seller, tx)]);
  const line = toLine(payment.amountExcl, payment.vatRate);
  const totals = calculateTotals([line]);
  const invoiceDate = today();
  const [draft] = await tx
    .insert(invoice)
    .values({
      organizationId: seller.id,
      customerId,
      invoiceDate,
      paymentTermDays,
      dueDate: addDays(invoiceDate, paymentTermDays),
      notes: payment.isTest ? "Testbetaling. Er is niets echt betaald." : "",
      ...totalColumns(totals),
    })
    .returning({ id: invoice.id });
  await tx.insert(invoiceLine).values({
    organizationId: seller.id,
    invoiceId: draft.id,
    position: 0,
    description: `weFactly ${bought.name}, ${terms[payment.term].label.toLowerCase()}\n${formatDate(period.start, "long")} tot en met ${formatDate(period.end, "long")}`,
    quantity: "1.00",
    priceExcl: (line.priceExcl / 10_000).toFixed(4),
    priceIncl: toEuros(line.priceIncl),
    priceBasis: line.priceBasis,
    vatRate: line.vatRate,
  });
  const parties = await getCurrentParties(tx, seller, customerId);
  if (missingOfCompany(parties.company).length > 0 || missingOfCustomer(parties.customer).length > 0) return { customerId, invoiceId: draft.id, bookingId: null, number: null };

  const number = await numberInvoice(tx, seller.id, draft.id, { parties });
  const [booking] = await tx
    .insert(invoicePayment)
    .values({ organizationId: seller.id, invoiceId: draft.id, amount: toEuros(payment.amountIncl), paidOn, method: "online", createdByName: payment.isTest ? "Mollie (test)" : "Mollie" })
    .returning({ id: invoicePayment.id });
  await updateSettlement(tx, seller.id, draft.id);
  return { customerId, invoiceId: draft.id, bookingId: booking.id, number };
}

/** Mailt de betaalde factuur vanaf het eigen bedrijf. Lukt dat niet, dan krijgt de eigenaar een melding; de klant kan de factuur altijd zelf downloaden. */
export async function mailPlanInvoice(seller: Organization, invoiceId: string) {
  let problem = "";
  let number = "";
  try {
    const purpose = { type: "thanks" } as const;
    const document = await loadDocument(seller, "invoice", invoiceId, purpose);
    if (!document.ok) return;
    number = document.number;
    const to = await getRecipient(seller.id, "invoice", document.customerId);
    if (to) {
      const { subject, text } = await composeDocument(seller.id, document);
      const result = await deliverDocument({ organization: seller, kind: "invoice", id: invoiceId, document, purpose, to: [to], subject, message: text, sender: { id: null, name: "Automatisch" } });
      if (result.ok) return;
      problem = result.message;
    } else {
      problem = "De klant heeft geen e-mailadres.";
    }
  } catch (error) {
    console.error("Factuur voor een pakket mailen mislukt", error);
    problem = "Er ging iets mis bij het versturen.";
  }
  await db
    .insert(notification)
    .values({ organizationId: seller.id, kind: "reminder_failed", subjectKey: `${invoiceId}:pakket`, title: `Factuur ${number} is niet gemaild`, body: problem, href: `/facturen?bekijk=${invoiceId}` })
    .onConflictDoNothing();
}
