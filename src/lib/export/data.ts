import "server-only";

import { and, asc, eq, gte, isNotNull, isNull, lte, ne, or, sql } from "drizzle-orm";

import { paymentLabels } from "@/app/(app)/facturen/invoice";
import { getQuoteStatus, quoteStatuses } from "@/app/(app)/offertes/quote";
import { db } from "@/db";
import { customer, customerContact, customerGroup, invoice, invoiceLine, invoicePayment, mailMessage, product, productGroup, productUnit, quote, quoteLine } from "@/db/schema";
import { countries } from "@/lib/countries";
import { today } from "@/lib/dates";
import { calculateTotals, getInvoiceStatus, invoiceStatuses, lineTotalExcl, openAmount, toAmountLine, toDueFields } from "@/lib/invoice";
import { getMailedOn } from "@/lib/mail/log";
import { getReminders } from "@/lib/reminder-store";

import { defineSheet, type Sheet } from "./sheets";

const day = (moment: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Amsterdam" }).format(moment);
const minute = new Intl.DateTimeFormat("nl-NL", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Amsterdam" });
const yesNo = (value: boolean) => (value ? "Ja" : "Nee");
const countryName = (code: string) => countries.find((item) => item.value === code)?.label ?? code;
const mailKinds = { quote: "Offerte", invoice: "Factuur", invitation: "Uitnodiging" };

export type DocumentRef = { kind: "invoice" | "quote"; id: string; number: string; year: string };
export type Administration = { sheets: Sheet[]; documents: DocumentRef[]; productImages: { number: string; imageId: string }[] };

/** Definitieve facturen en verstuurde offertes krijgen een pdf. Een concept is nog geen document. */
const hasPdf = { invoice: ne(invoice.status, "draft"), quote: ne(quote.status, "draft") };

const periodOf = (year: number | null) => ({ from: `${year}-01-01`, to: `${year}-12-31` });
const inYear = (column: typeof invoice.invoiceDate | typeof quote.quoteDate | typeof invoicePayment.paidOn, year: number | null) =>
  year === null ? undefined : and(gte(column, periodOf(year).from), lte(column, periodOf(year).to));

/** De jaren waaruit iemand kan kiezen, het nieuwste eerst. */
export async function getExportYears(organizationId: string) {
  const { rows } = await db.execute<{ year: number }>(sql`
    select distinct extract(year from day)::int as year from (
      select ${invoice.invoiceDate} as day from ${invoice} where ${invoice.organizationId} = ${organizationId}
      union select ${quote.quoteDate} from ${quote} where ${quote.organizationId} = ${organizationId}
      union select ${invoicePayment.paidOn} from ${invoicePayment} where ${invoicePayment.organizationId} = ${organizationId}
    ) days order by year desc`);
  return rows.map((row) => row.year);
}

export async function countExportDocuments(organizationId: string, year: number | null) {
  const [invoices, quotes] = await Promise.all([
    db.$count(invoice, and(eq(invoice.organizationId, organizationId), hasPdf.invoice, inYear(invoice.invoiceDate, year))),
    db.$count(quote, and(eq(quote.organizationId, organizationId), hasPdf.quote, inYear(quote.quoteDate, year))),
  ]);
  return invoices + quotes;
}

/** Alle gegevens van een bedrijf. Klanten en producten gaan altijd helemaal mee, de rest alleen van het gekozen jaar. */
export async function readAdministration(organizationId: string, year: number | null): Promise<Administration> {
  const [quoteMails, invoiceMails] = await Promise.all([getMailedOn(organizationId, "quote"), getMailedOn(organizationId, "invoice")]);
  const data = await db.transaction(
    async (tx) => ({
      customers: await tx
        .select({ customer, group: customerGroup.name })
        .from(customer)
        .leftJoin(customerGroup, and(eq(customerGroup.id, customer.groupId), eq(customerGroup.organizationId, customer.organizationId)))
        .where(eq(customer.organizationId, organizationId))
        .orderBy(asc(customer.number)),
      contacts: await tx
        .select({ contact: customerContact, number: customer.number, name: customer.name })
        .from(customerContact)
        .innerJoin(customer, and(eq(customer.id, customerContact.customerId), eq(customer.organizationId, customerContact.organizationId)))
        .where(eq(customerContact.organizationId, organizationId))
        .orderBy(asc(customer.number), asc(customerContact.position)),
      products: await tx
        .select({ product, group: productGroup.name, unit: productUnit.name })
        .from(product)
        .leftJoin(productGroup, and(eq(productGroup.id, product.groupId), eq(productGroup.organizationId, product.organizationId)))
        .leftJoin(productUnit, and(eq(productUnit.id, product.unitId), eq(productUnit.organizationId, product.organizationId)))
        .where(eq(product.organizationId, organizationId))
        .orderBy(asc(product.number)),
      quotes: await tx
        .select({ quote, customer: { number: customer.number, name: customer.name } })
        .from(quote)
        .innerJoin(customer, and(eq(customer.id, quote.customerId), eq(customer.organizationId, quote.organizationId)))
        .where(and(eq(quote.organizationId, organizationId), inYear(quote.quoteDate, year)))
        .orderBy(asc(quote.quoteDate), asc(quote.number)),
      quoteLines: await tx
        .select({ line: quoteLine, number: quote.number, date: quote.quoteDate, product: product.number })
        .from(quoteLine)
        .innerJoin(quote, and(eq(quote.id, quoteLine.quoteId), eq(quote.organizationId, quoteLine.organizationId)))
        .leftJoin(product, and(eq(product.id, quoteLine.productId), eq(product.organizationId, quoteLine.organizationId)))
        .where(and(eq(quoteLine.organizationId, organizationId), inYear(quote.quoteDate, year)))
        .orderBy(asc(quote.quoteDate), asc(quote.number), asc(quoteLine.position)),
      invoices: await tx
        .select({ invoice, customer: { number: customer.number, name: customer.name } })
        .from(invoice)
        .innerJoin(customer, and(eq(customer.id, invoice.customerId), eq(customer.organizationId, invoice.organizationId)))
        .where(and(eq(invoice.organizationId, organizationId), inYear(invoice.invoiceDate, year)))
        .orderBy(asc(invoice.invoiceDate), asc(invoice.number)),
      invoiceLines: await tx
        .select({ line: invoiceLine, number: invoice.number, date: invoice.invoiceDate, product: product.number })
        .from(invoiceLine)
        .innerJoin(invoice, and(eq(invoice.id, invoiceLine.invoiceId), eq(invoice.organizationId, invoiceLine.organizationId)))
        .leftJoin(product, and(eq(product.id, invoiceLine.productId), eq(product.organizationId, invoiceLine.organizationId)))
        .where(and(eq(invoiceLine.organizationId, organizationId), inYear(invoice.invoiceDate, year)))
        .orderBy(asc(invoice.invoiceDate), asc(invoice.number), asc(invoiceLine.invoiceId), asc(invoiceLine.position)),
      payments: await tx
        .select({ payment: invoicePayment, number: invoice.number, parties: invoice.parties })
        .from(invoicePayment)
        .innerJoin(invoice, and(eq(invoice.id, invoicePayment.invoiceId), eq(invoice.organizationId, invoicePayment.organizationId)))
        .where(and(eq(invoicePayment.organizationId, organizationId), or(ne(invoicePayment.amount, "0"), ne(invoicePayment.costs, "0")), inYear(invoicePayment.paidOn, year)))
        .orderBy(asc(invoicePayment.paidOn), asc(invoicePayment.createdAt)),
      // Een creditfactuur of offerte kan uit een ander jaar komen dan de factuur.
      invoiceNumbers: await tx.select({ id: invoice.id, number: invoice.number }).from(invoice).where(eq(invoice.organizationId, organizationId)),
      quoteNumbers: await tx.select({ id: quote.id, number: quote.number }).from(quote).where(eq(quote.organizationId, organizationId)),
      invoicedQuotes: await tx
        .select({ id: invoice.quoteId })
        .from(invoice)
        .where(and(eq(invoice.organizationId, organizationId), isNotNull(invoice.quoteId), or(isNull(invoice.settledBy), ne(invoice.settledBy, "credit")))),
      reminders: await getReminders(tx, organizationId),
      mails: await tx
        .select()
        .from(mailMessage)
        .where(and(eq(mailMessage.organizationId, organizationId), year === null ? undefined : sql`extract(year from ${mailMessage.sentAt} at time zone 'Europe/Amsterdam') = ${year}`))
        .orderBy(asc(mailMessage.sentAt)),
    }),
    // Alles van hetzelfde moment, ook als iemand ondertussen doorwerkt.
    { isolationLevel: "repeatable read", accessMode: "read only" },
  );

  const date = today();
  const invoiceNumber = new Map(data.invoiceNumbers.map((row) => [row.id, row.number]));
  const quoteNumber = new Map(data.quoteNumbers.map((row) => [row.id, row.number]));
  const invoicedQuotes = new Set(data.invoicedQuotes.map((row) => row.id));
  const inCollection = new Set(data.reminders.filter((row) => row.step === "collection").map((row) => row.invoiceId));
  const linesByInvoice = Map.groupBy(data.invoiceLines, ({ line }) => line.invoiceId);
  const vatRows = data.invoices.flatMap(({ invoice: item }) =>
    calculateTotals((linesByInvoice.get(item.id) ?? []).map(({ line }) => toAmountLine(line))).rates.map((rate) => ({ number: item.number, date: item.invoiceDate, ...rate })),
  );
  const draft = "Concept";

  type Line = { line: (typeof data.invoiceLines)[number]["line"] | (typeof data.quoteLines)[number]["line"]; number: string | null; date: string; product: string | null };
  const lineSheet = (title: string, file: string, label: string, rows: Line[]) =>
    defineSheet(title, file, rows, [
      { header: label, value: (row) => row.number ?? draft },
      { header: "Datum", type: "date", value: (row) => row.date },
      { header: "Regel", type: "number", value: (row) => row.line.position + 1 },
      { header: "Productnummer", value: (row) => row.product },
      { header: "Omschrijving", width: 45, value: (row) => row.line.description },
      { header: "Aantal", type: "number", value: (row) => Number(row.line.quantity) },
      { header: "Eenheid", width: 12, value: (row) => row.line.unit },
      { header: "Prijs excl. btw", type: "price", width: 15, value: (row) => Number(row.line.priceExcl) },
      { header: "Prijs incl. btw", type: "money", width: 15, value: (row) => Number(row.line.priceIncl) },
      { header: "Btw %", type: "number", value: (row) => row.line.vatRate },
      { header: "Totaal excl. btw", type: "money", width: 16, value: (row) => lineTotalExcl(toAmountLine(row.line)) / 100 },
    ]);

  const sheets = [
    defineSheet("Klanten", "klanten", data.customers, [
      { header: "Klantnummer", width: 14, value: (row) => row.customer.number },
      { header: "Naam", width: 30, value: (row) => row.customer.name },
      { header: "Soort", width: 12, value: (row) => (row.customer.kind === "business" ? "Zakelijk" : "Particulier") },
      { header: "Groep", value: (row) => row.group },
      { header: "Straat en huisnummer", width: 28, value: (row) => row.customer.street },
      { header: "Postcode", width: 10, value: (row) => row.customer.zipCode },
      { header: "Plaats", value: (row) => row.customer.city },
      { header: "Land", width: 14, value: (row) => countryName(row.customer.country) },
      { header: "E-mailadres", width: 30, value: (row) => row.customer.email },
      { header: "E-mailadres voor facturen", width: 30, value: (row) => row.customer.invoiceEmail },
      { header: "Telefoonnummer", value: (row) => row.customer.phone },
      { header: "Mobiel nummer", value: (row) => row.customer.mobile },
      { header: "Website", value: (row) => row.customer.website },
      { header: "KVK-nummer", width: 14, value: (row) => row.customer.cocNumber },
      { header: "Btw-nummer", value: (row) => row.customer.vatNumber },
      { header: "IBAN", width: 26, value: (row) => row.customer.iban },
      { header: "Betaaltermijn in dagen", type: "number", width: 22, value: (row) => row.customer.paymentTermDays },
      { header: "Automatische herinneringen", width: 26, value: (row) => yesNo(row.customer.autoReminders) },
      { header: "Notities", width: 40, value: (row) => row.customer.notes },
      { header: "Toegevoegd op", type: "date", width: 15, value: (row) => day(row.customer.createdAt) },
    ]),
    defineSheet("Contactpersonen", "contactpersonen", data.contacts, [
      { header: "Klantnummer", width: 14, value: (row) => row.number },
      { header: "Klant", width: 30, value: (row) => row.name },
      { header: "Naam", width: 26, value: (row) => row.contact.name },
      { header: "Functie", value: (row) => row.contact.jobTitle },
      { header: "E-mailadres", width: 30, value: (row) => row.contact.email },
      { header: "Telefoonnummer", value: (row) => row.contact.phone },
      { header: "Mobiel nummer", value: (row) => row.contact.mobile },
      { header: "Eerste contactpersoon", width: 22, value: (row) => yesNo(row.contact.isPrimary) },
      { header: "Notities", width: 40, value: (row) => row.contact.notes },
    ]),
    defineSheet("Producten", "producten", data.products, [
      { header: "Productnummer", width: 16, value: (row) => row.product.number },
      { header: "Naam", width: 30, value: (row) => row.product.name },
      { header: "Omschrijving", width: 45, value: (row) => row.product.description },
      { header: "Groep", value: (row) => row.group },
      { header: "Eenheid", width: 12, value: (row) => row.unit },
      { header: "Prijs excl. btw", type: "price", width: 15, value: (row) => Number(row.product.priceExcl) },
      { header: "Prijs incl. btw", type: "money", width: 15, value: (row) => Number(row.product.priceIncl) },
      { header: "Btw %", type: "number", value: (row) => row.product.vatRate },
      { header: "Maximaal aantal", type: "number", width: 16, value: (row) => row.product.maxQuantity },
    ]),
    defineSheet("Offertes", "offertes", data.quotes, [
      { header: "Offertenummer", width: 16, value: (row) => row.quote.number },
      { header: "Datum", type: "date", value: (row) => row.quote.quoteDate },
      { header: "Geldig tot en met", type: "date", width: 17, value: (row) => row.quote.validUntil },
      { header: "Status", width: 14, value: (row) => quoteStatuses[getQuoteStatus({ ...row.quote, hasInvoice: invoicedQuotes.has(row.quote.id) }, date)] },
      { header: "Klantnummer", width: 14, value: (row) => row.quote.parties?.customer.number ?? row.customer.number },
      { header: "Klant", width: 30, value: (row) => row.quote.parties?.customer.name ?? row.customer.name },
      { header: "Referentie", value: (row) => row.quote.reference },
      { header: "Totaal excl. btw", type: "money", width: 16, value: (row) => Number(row.quote.totalExcl) },
      { header: "Btw", type: "money", value: (row) => Number(row.quote.totalVat) },
      { header: "Totaal incl. btw", type: "money", width: 16, value: (row) => Number(row.quote.totalIncl) },
      { header: "Laatst gemaild op", type: "date", width: 17, value: (row) => quoteMails.get(row.quote.id) ?? null },
      { header: "Opmerkingen", width: 40, value: (row) => row.quote.notes },
    ]),
    lineSheet("Offerteregels", "offerteregels", "Offertenummer", data.quoteLines),
    defineSheet("Facturen", "facturen", data.invoices, [
      { header: "Factuurnummer", width: 16, value: (row) => row.invoice.number ?? draft },
      { header: "Soort", width: 14, value: (row) => (row.invoice.creditsInvoiceId ? "Creditfactuur" : "Factuur") },
      { header: "Factuurdatum", type: "date", width: 14, value: (row) => row.invoice.invoiceDate },
      { header: "Leverdatum", type: "date", value: (row) => row.invoice.deliveryDate },
      { header: "Vervaldatum", type: "date", width: 13, value: (row) => row.invoice.dueDate },
      {
        header: "Status",
        width: 14,
        value: ({ invoice: item }) => invoiceStatuses[getInvoiceStatus({ ...toDueFields(item), settledBy: item.settledBy, mailedOn: invoiceMails.get(item.id) ?? null, inCollection: inCollection.has(item.id) }, date)],
      },
      { header: "Klantnummer", width: 14, value: (row) => row.invoice.parties?.customer.number ?? row.customer.number },
      { header: "Klant", width: 30, value: (row) => row.invoice.parties?.customer.name ?? row.customer.name },
      { header: "Referentie", value: (row) => row.invoice.reference },
      { header: "Credit op factuur", width: 18, value: (row) => (row.invoice.creditsInvoiceId ? (invoiceNumber.get(row.invoice.creditsInvoiceId) ?? null) : null) },
      { header: "Offerte", width: 14, value: (row) => (row.invoice.quoteId ? (quoteNumber.get(row.invoice.quoteId) ?? null) : null) },
      { header: "Totaal excl. btw", type: "money", width: 16, value: (row) => Number(row.invoice.totalExcl) },
      { header: "Btw", type: "money", value: (row) => Number(row.invoice.totalVat) },
      { header: "Totaal incl. btw", type: "money", width: 16, value: (row) => Number(row.invoice.totalIncl) },
      { header: "Betaald of verrekend", type: "money", width: 20, value: (row) => Number(row.invoice.paidTotal) },
      { header: "Nog open", type: "money", value: ({ invoice: item }) => (item.status === "draft" ? null : openAmount(toDueFields(item))) },
      { header: "Voldaan op", type: "date", value: (row) => row.invoice.settledOn },
      { header: "Laatst gemaild op", type: "date", width: 17, value: (row) => invoiceMails.get(row.invoice.id) ?? null },
      { header: "Opmerkingen", width: 40, value: (row) => row.invoice.notes },
    ]),
    lineSheet("Factuurregels", "factuurregels", "Factuurnummer", data.invoiceLines),
    defineSheet("Btw per factuur", "btw-per-factuur", vatRows, [
      { header: "Factuurnummer", width: 16, value: (row) => row.number ?? draft },
      { header: "Factuurdatum", type: "date", width: 14, value: (row) => row.date },
      { header: "Btw %", type: "number", value: (row) => row.rate },
      { header: "Bedrag excl. btw", type: "money", width: 17, value: (row) => row.excl / 100 },
      { header: "Btw", type: "money", value: (row) => row.vat / 100 },
    ]),
    defineSheet("Betalingen", "betalingen", data.payments, [
      { header: "Factuurnummer", width: 16, value: (row) => row.number },
      { header: "Klant", width: 30, value: (row) => row.parties?.customer.name ?? null },
      { header: "Datum", type: "date", value: (row) => row.payment.paidOn },
      { header: "Bedrag", type: "money", value: (row) => Number(row.payment.amount) },
      { header: "Aanmaningskosten", type: "money", width: 18, value: (row) => Number(row.payment.costs) },
      { header: "Hoe", width: 26, value: (row) => (row.payment.method === "credit" ? "Verrekend met creditfactuur" : paymentLabels[row.payment.method]) },
      { header: "Ingevoerd door", value: (row) => row.payment.createdByName },
    ]),
    defineSheet("Verstuurde mails", "verstuurde-mails", data.mails, [
      { header: "Moment", width: 18, value: (row) => minute.format(row.sentAt) },
      { header: "Soort", width: 14, value: (row) => mailKinds[row.kind] },
      { header: "Nummer", width: 16, value: (row) => row.documentNumber },
      { header: "Aan", width: 34, value: (row) => row.recipients },
      { header: "Onderwerp", width: 45, value: (row) => row.subject },
      { header: "Uitkomst", width: 12, value: (row) => (row.status === "sent" ? "Verzonden" : "Mislukt") },
      { header: "Verstuurd door", value: (row) => row.sentByName },
    ]),
  ];

  return {
    sheets,
    documents: [
      ...data.invoices.flatMap(({ invoice: item }) => (item.number ? [{ kind: "invoice" as const, id: item.id, number: item.number, year: item.invoiceDate.slice(0, 4) }] : [])),
      ...data.quotes.flatMap(({ quote: item }) => (item.status === "draft" ? [] : [{ kind: "quote" as const, id: item.id, number: item.number, year: item.quoteDate.slice(0, 4) }])),
    ],
    productImages: data.products.flatMap(({ product: item }) => (item.imageId ? [{ number: item.number, imageId: item.imageId }] : [])),
  };
}
