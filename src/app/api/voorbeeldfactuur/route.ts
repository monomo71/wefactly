import { addDays, formatDate, today } from "@/lib/dates";
import { toCompanyParty } from "@/lib/document-data";
import { pdfResponse, renderDocumentPdf, spacedIban } from "@/lib/document-pdf";
import { type LogoSize, logoSizes } from "@/lib/invoice";
import { requireOrganization } from "@/lib/session";
import { getSettings } from "@/lib/settings";

const line = { priceBasis: "excl" as const, vatRate: 21 };

/** Een factuur met verzonnen klant en regels, om de opmaak te bekijken. Er wordt niets opgeslagen. */
export async function GET(request: Request) {
  const { organization } = await requireOrganization();
  const settings = await getSettings(organization);
  const choice = new URL(request.url).searchParams.get("logo") ?? "";
  const logoSize = Object.hasOwn(logoSizes, choice) ? (choice as LogoSize) : settings.logoSize;
  const company = { ...toCompanyParty(settings), logoSize };
  const date = today();
  const dueDate = formatDate(addDays(date, settings.paymentTermDays), "long");
  const pdf = await renderDocumentPdf({
    title: "Factuur",
    number: "VOORBEELD",
    subtitle: "Voorbeeld, niet geldig",
    parties: { company, customer: { number: "KLT-0000", name: "Voorbeeld BV", contactName: "Sam de Vries", street: "Voorbeeldstraat 1", zipCode: "1234 AB", city: "Utrecht", country: "NL", vatNumber: "" } },
    details: [
      ["Factuurnummer", "VOORBEELD"],
      ["Factuurdatum", formatDate(date, "long")],
      ["Vervaldatum", dueDate],
      ["Klantnummer", "KLT-0000"],
    ],
    lines: [
      { ...line, id: "1", description: "Advies\nGesprek op locatie", quantity: "2", unit: "uur", priceExcl: "85", priceIncl: "102.85" },
      { ...line, id: "2", description: "Onderhoud", quantity: "1", unit: "maand", priceExcl: "45", priceIncl: "54.45" },
    ],
    totalLabel: "Te betalen",
    notes: "",
    closing: `Graag € 260,15 uiterlijk ${dueDate} overmaken naar ${spacedIban(company.iban) || "(IBAN ontbreekt)"} ten name van ${company.accountHolder || company.name}, onder vermelding van VOORBEELD.`,
  });
  return pdfResponse(pdf, "voorbeeldfactuur");
}
