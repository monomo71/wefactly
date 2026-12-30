import "server-only";

import { formatDate } from "@/lib/dates";
import { type DocumentContent, euro, renderDocumentPdf, spacedIban } from "@/lib/document-pdf";
import { calculateTotals, openAmount, openDeposit, toAmountLine, toDueFields } from "@/lib/invoice";
import type { InvoiceDocumentData } from "@/lib/invoice-data";

/** Meer betalingen dan dit komen samen op één regel, zodat het kader altijd op de pagina past. */
const MAX_PAYMENT_ROWS = 6;
const cents = (value: string | number) => Math.round(Number(value) * 100);

/** Wat er al betaald of verrekend is, of undefined zolang er niets is ontvangen. */
function paymentBox({ invoice, payments }: InvoiceDocumentData): DocumentContent["payments"] {
  if (invoice.creditsInvoiceId || payments.length === 0) return undefined;
  const paid = payments.reduce((sum, item) => sum + cents(item.amount), 0);
  const rows: [string, string][] =
    payments.length > MAX_PAYMENT_ROWS
      ? [[`Betaald in ${payments.length} keer`, euro(-paid)]]
      : payments.map((item) => [`${item.method === "credit" ? "Creditfactuur van" : "Betaald op"} ${formatDate(item.paidOn, "long")}`, euro(-cents(item.amount))]);
  return { rows, total: ["Nog te betalen", euro(cents(openAmount(toDueFields(invoice))))] };
}

export function renderInvoicePdf(data: InvoiceDocumentData) {
  const { invoice, lines, parties, creditedNumber, quoteNumber } = data;
  const payments = paymentBox(data);
  const { company, customer } = parties;
  const { incl } = calculateTotals(lines.map(toAmountLine));
  const isCredit = invoice.creditsInvoiceId !== null;
  const number = invoice.number ?? "Concept";

  const details: DocumentContent["details"] = [
    ["Factuurnummer", number],
    ["Factuurdatum", formatDate(invoice.invoiceDate, "long")],
  ];
  if (invoice.deliveryDate) details.push(["Leverdatum", formatDate(invoice.deliveryDate, "long")]);
  const deposit = !isCredit && incl > 0 && invoice.depositAmount !== null && invoice.depositDueDate !== null
    ? { amount: Math.round(Number(invoice.depositAmount) * 100), dueDate: formatDate(invoice.depositDueDate, "long") }
    : null;
  if (deposit) details.push(["Aanbetaling vóór of op", deposit.dueDate]);
  if (!isCredit) details.push(["Vervaldatum", formatDate(invoice.dueDate, "long")]);
  if (creditedNumber) details.push(["Credit op factuur", creditedNumber]);
  if (quoteNumber) details.push(["Offerte", quoteNumber]);
  details.push(["Klantnummer", customer.number]);
  if (invoice.reference) details.push(["Uw referentie", invoice.reference]);

  let closing = "";
  if (isCredit) closing = "Dit bedrag verrekenen we met de openstaande factuur of betalen we aan u terug.";
  else if (invoice.settledBy === "credit") closing = "Deze factuur is verrekend met een creditfactuur. U hoeft niets meer over te maken.";
  else if (invoice.settledBy === "payment" && invoice.settledOn && payments) closing = `Deze factuur is op ${formatDate(invoice.settledOn, "long")} volledig voldaan. U hoeft niets meer over te maken.`;
  else if (incl > 0) {
    const fields = toDueFields(invoice);
    const open = cents(openAmount(fields));
    const openPart = cents(openDeposit(fields));
    const dueDate = formatDate(invoice.dueDate, "long");
    const account = `naar ${spacedIban(company.iban) || "(IBAN ontbreekt)"} ten name van ${company.accountHolder || company.name}, onder vermelding van ${number}.`;
    const share = openPart === deposit?.amount ? ` (${invoice.depositPercent}%)` : "";
    closing = deposit && openPart > 0 && openPart < open
      ? `Graag ${euro(openPart)}${share} vooraf overmaken, uiterlijk ${deposit.dueDate}, en de resterende ${euro(open - openPart)} uiterlijk ${dueDate}. U kunt beide bedragen overmaken ${account}`
      : `Graag ${payments ? `het openstaande bedrag van ${euro(open)}` : euro(open)} uiterlijk ${dueDate} overmaken ${account}`;
  }

  return renderDocumentPdf({
    title: isCredit ? "Creditfactuur" : "Factuur",
    number,
    subtitle: invoice.number ? undefined : "Concept, nog niet geldig",
    parties,
    details,
    lines,
    totalLabel: isCredit ? "Totaal credit" : payments ? "Totaal inclusief btw" : "Te betalen",
    payments,
    notes: invoice.notes,
    closing,
  });
}
