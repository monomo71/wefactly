import "server-only";

import { formatDate } from "@/lib/dates";
import { type DocumentContent, euro, renderDocumentPdf, spacedIban } from "@/lib/document-pdf";
import { calculateTotals, toAmountLine } from "@/lib/invoice";
import type { InvoiceDocumentData } from "@/lib/invoice-data";

export function renderInvoicePdf({ invoice, lines, parties, creditedNumber, quoteNumber }: InvoiceDocumentData) {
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
  else if (incl > 0) {
    const dueDate = formatDate(invoice.dueDate, "long");
    const account = `naar ${spacedIban(company.iban) || "(IBAN ontbreekt)"} ten name van ${company.accountHolder || company.name}, onder vermelding van ${number}.`;
    closing = deposit
      ? `Graag ${euro(deposit.amount)} (${invoice.depositPercent}%) vooraf overmaken, uiterlijk ${deposit.dueDate}, en de resterende ${euro(incl - deposit.amount)} uiterlijk ${dueDate}. U kunt beide bedragen overmaken ${account}`
      : `Graag ${euro(incl)} uiterlijk ${dueDate} overmaken ${account}`;
  }

  return renderDocumentPdf({
    title: isCredit ? "Creditfactuur" : "Factuur",
    number,
    subtitle: invoice.number ? undefined : "Concept, nog niet geldig",
    parties,
    details,
    lines,
    totalLabel: isCredit ? "Totaal credit" : "Te betalen",
    notes: invoice.notes,
    closing,
  });
}
