import "server-only";

import path from "node:path";
import { Document, Font, Image, Page, renderToBuffer, StyleSheet, Text, View } from "@react-pdf/renderer";

import { countries } from "@/lib/countries";
import { readImage } from "@/lib/images";
import { calculateTotals, type InvoiceParties, lineTotalExcl, type LogoSize, toAmountLine } from "@/lib/invoice";
import { formatEuro, formatQuantity } from "@/lib/price";

const font = (name: string) => path.join(process.cwd(), "assets/fonts", name);
Font.register({ family: "Geist", fonts: [{ src: font("Geist-Regular.ttf") }, { src: font("Geist-SemiBold.ttf"), fontWeight: 600 }] });
// Geen Engelse woordafbreking. Alleen een woord dat niet op de regel past, wordt geknipt.
Font.registerHyphenationCallback((word) => (word.length > 30 ? (word.match(/.{1,30}/gu) ?? [word]) : [word]));

const muted = "#6b6560";
const line = "#d9d5d1";
const styles = StyleSheet.create({
  page: { fontFamily: "Geist", fontSize: 9, lineHeight: 1.45, color: "#111111", paddingTop: 48, paddingBottom: 92, paddingHorizontal: 48 },
  row: { flexDirection: "row", justifyContent: "space-between" },
  bold: { fontWeight: 600 },
  muted: { color: muted },
  logo: { objectFit: "contain", objectPosition: "left top" },
  title: { fontSize: 22, lineHeight: 1.2, fontWeight: 600 },
  label: { fontSize: 7, textTransform: "uppercase", color: muted },
  parties: { flexDirection: "row", justifyContent: "space-between", marginTop: 36, marginBottom: 32 },
  meta: { width: 220 },
  tableHead: { flexDirection: "row", borderTopWidth: 0.75, borderBottomWidth: 0.75, borderColor: "#111111", paddingVertical: 6 },
  tableRow: { flexDirection: "row", borderBottomWidth: 0.5, borderColor: line, paddingVertical: 7 },
  description: { flex: 1, paddingRight: 12 },
  quantity: { width: 76, textAlign: "right" },
  price: { width: 76, textAlign: "right" },
  vat: { width: 40, textAlign: "right" },
  total: { width: 82, textAlign: "right" },
  totals: { width: 236, marginLeft: "auto", marginTop: 14 },
  totalRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 2.5 },
  grandTotal: { flexDirection: "row", justifyContent: "space-between", borderTopWidth: 0.75, borderColor: "#111111", marginTop: 5, paddingTop: 7, fontSize: 12, fontWeight: 600 },
  payments: { backgroundColor: "#f3f1f0", marginTop: 10, paddingVertical: 7, paddingHorizontal: 10 },
  paymentsTotal: { flexDirection: "row", justifyContent: "space-between", borderTopWidth: 0.5, borderColor: muted, marginTop: 4, paddingTop: 6, fontSize: 10.5, fontWeight: 600 },
  text: { marginTop: 24 },
  footer: { position: "absolute", left: 48, right: 48, bottom: 30, borderTopWidth: 0.5, borderColor: line, paddingTop: 9, fontSize: 7.5, color: muted, flexDirection: "row", justifyContent: "space-between" },
});

/** Het logo past altijd binnen dit vlak, in punten: 72 punten is 2,54 cm. */
const logoBoxes: Record<LogoSize, { maxWidth: number; maxHeight: number }> = {
  small: { maxWidth: 95, maxHeight: 32 },
  medium: { maxWidth: 140, maxHeight: 47 },
  large: { maxWidth: 190, maxHeight: 64 },
};

const unitPrice = new Intl.NumberFormat("nl-NL", { style: "currency", currency: "EUR", minimumFractionDigits: 2, maximumFractionDigits: 4 });
export const euro = (cents: number) => formatEuro(cents / 100);
export const spacedIban = (iban: string) => iban.replace(/(.{4})(?=.)/g, "$1 ");

function addressLines(address: InvoiceParties["customer"] | InvoiceParties["company"], homeCountry: string) {
  const country = address.country === homeCountry ? "" : (countries.find((item) => item.value === address.country)?.label ?? address.country);
  return [address.street, `${address.zipCode} ${address.city}`.trim(), country].filter(Boolean);
}

function MetaRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.muted}>{label}</Text>
      <Text style={{ maxWidth: 140, textAlign: "right" }}>{value}</Text>
    </View>
  );
}

export type DocumentLine = Parameters<typeof toAmountLine>[0] & { id: string; description: string; unit: string };
export type DocumentContent = {
  title: string;
  number: string;
  /** Kleine tekst onder de titel, bijvoorbeeld dat het een concept is. */
  subtitle?: string;
  parties: InvoiceParties;
  /** Gegevens rechtsboven, op volgorde. */
  details: [label: string, value: string][];
  lines: DocumentLine[];
  totalLabel: string;
  /** Kader onder het totaal met wat er al betaald is en wat er nog openstaat. */
  payments?: { rows: [label: string, value: string][]; total: [label: string, value: string] };
  notes: string;
  closing: string;
};

function DocumentPdf({ content, logo }: { content: DocumentContent; logo: Buffer | null }) {
  const { title, number, subtitle, parties, details, lines, totalLabel, payments, notes, closing } = content;
  const { company, customer } = parties;
  const amounts = lines.map(toAmountLine);
  const totals = calculateTotals(amounts);

  return (
    <Document title={`${title} ${number}`} author={company.name} language="nl">
      <Page size="A4" style={styles.page}>
        <View style={styles.row}>
          <View style={{ width: 230 }}>
            {/* eslint-disable-next-line jsx-a11y/alt-text -- een pdf-afbeelding kent geen alt */}
            {logo ? <Image src={{ data: logo, format: "png" }} style={[styles.logo, logoBoxes[company.logoSize ?? "large"]]} /> : <Text style={{ fontSize: 14, fontWeight: 600 }}>{company.name}</Text>}
          </View>
          <View style={{ width: 220, alignItems: "flex-end" }}>
            <Text style={styles.title}>{title}</Text>
            {subtitle ? <Text style={styles.label}>{subtitle}</Text> : null}
          </View>
        </View>

        <View style={styles.parties}>
          <View style={{ width: 230 }}>
            <Text style={styles.bold}>{customer.name}</Text>
            {customer.contactName && customer.contactName !== customer.name ? <Text>T.a.v. {customer.contactName}</Text> : null}
            {addressLines(customer, company.country).map((item) => <Text key={item}>{item}</Text>)}
            {customer.vatNumber ? <Text style={[styles.muted, { marginTop: 4 }]}>Btw-nummer {customer.vatNumber}</Text> : null}
          </View>
          <View style={styles.meta}>
            {details.map(([label, value]) => <MetaRow key={label} label={label} value={value} />)}
          </View>
        </View>

        <View style={styles.tableHead} fixed>
          <Text style={[styles.label, styles.description]}>Omschrijving</Text>
          <Text style={[styles.label, styles.quantity]}>Aantal</Text>
          <Text style={[styles.label, styles.price]}>Prijs excl.</Text>
          <Text style={[styles.label, styles.vat]}>Btw</Text>
          <Text style={[styles.label, styles.total]}>Totaal excl.</Text>
        </View>
        {lines.map((item, index) => {
          const [first, ...rest] = item.description.split("\n");
          return (
            <View key={item.id} style={styles.tableRow} wrap={item.description.length > 800}>
              <View style={styles.description}>
                <Text>{first}</Text>
                {rest.length > 0 && <Text style={styles.muted}>{rest.join("\n")}</Text>}
              </View>
              <Text style={styles.quantity}>{`${formatQuantity(amounts[index].quantity)} ${item.unit}`.trim()}</Text>
              <Text style={styles.price}>{unitPrice.format(Number(item.priceExcl))}</Text>
              <Text style={styles.vat}>{item.vatRate}%</Text>
              <Text style={styles.total}>{euro(lineTotalExcl(amounts[index]))}</Text>
            </View>
          );
        })}

        <View style={styles.totals} wrap={false}>
          <View style={styles.totalRow}>
            <Text>Totaal exclusief btw</Text>
            <Text>{euro(totals.excl)}</Text>
          </View>
          {totals.rates.map((item) => (
            <View key={item.rate} style={styles.totalRow}>
              <Text style={styles.muted}>{item.rate}% btw over {euro(item.excl)}</Text>
              <Text>{euro(item.vat)}</Text>
            </View>
          ))}
          <View style={styles.grandTotal}>
            <Text>{totalLabel}</Text>
            <Text>{euro(totals.incl)}</Text>
          </View>
          {payments ? (
            <View style={styles.payments}>
              {payments.rows.map(([label, value], index) => (
                <View key={index} style={styles.totalRow}>
                  <Text>{label}</Text>
                  <Text>{value}</Text>
                </View>
              ))}
              <View style={styles.paymentsTotal}>
                <Text>{payments.total[0]}</Text>
                <Text>{payments.total[1]}</Text>
              </View>
            </View>
          ) : null}
        </View>

        {notes ? <Text style={styles.text}>{notes}</Text> : null}
        {closing ? <Text style={styles.text}>{closing}</Text> : null}

        <View style={styles.footer} fixed>
          <View style={{ width: 170 }}>
            <Text style={styles.bold}>{company.name}</Text>
            {addressLines(company, company.country).map((item) => <Text key={item}>{item}</Text>)}
          </View>
          <View style={{ width: 160 }}>
            {[company.email, company.phone, company.website.replace(/^https?:\/\//, "")].filter(Boolean).map((item) => <Text key={item}>{item}</Text>)}
          </View>
          <View style={{ width: 160 }}>
            {company.cocNumber ? <Text>KVK {company.cocNumber}</Text> : null}
            {company.vatNumber ? <Text>Btw {company.vatNumber}</Text> : null}
            {company.iban ? <Text>IBAN {spacedIban(company.iban)}</Text> : null}
          </View>
        </View>
        <Text fixed style={{ position: "absolute", left: 48, right: 48, top: 806, lineHeight: 1, textAlign: "right", fontSize: 7, color: muted }} render={({ pageNumber, totalPages }) => (totalPages > 1 ? `Pagina ${pageNumber} van ${totalPages}` : "")} />
      </Page>
    </Document>
  );
}

/** De vaste opmaak van offertes en facturen. */
export async function renderDocumentPdf(content: DocumentContent) {
  const { logoId } = content.parties.company;
  // Zonder logobestand blijft het document bruikbaar: dan staat de bedrijfsnaam bovenaan.
  const logo = logoId
    ? await readImage("logo", logoId, "groot").catch((error) => {
        console.error("Logo lezen mislukt", error);
        return null;
      })
    : null;
  return renderToBuffer(<DocumentPdf content={content} logo={logo} />);
}

export const pdfFilename = (name: string) => `${name.replace(/[^A-Za-z0-9_-]/g, "-")}.pdf`;

export function pdfResponse(pdf: Buffer, name: string) {
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${pdfFilename(name)}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
