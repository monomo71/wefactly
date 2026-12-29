import "server-only";

import path from "node:path";
import { Document, Font, Image, Page, renderToBuffer, StyleSheet, Text, View } from "@react-pdf/renderer";

import { countries } from "@/lib/countries";
import { formatDate } from "@/lib/dates";
import { readImage } from "@/lib/images";
import { calculateTotals, type InvoiceParties, lineTotalExcl, toAmountLine } from "@/lib/invoice";
import type { InvoiceDocumentData } from "@/lib/invoice-data";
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
  logo: { maxWidth: 190, maxHeight: 64, objectFit: "contain", objectPosition: "left top" },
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
  text: { marginTop: 24 },
  footer: { position: "absolute", left: 48, right: 48, bottom: 30, borderTopWidth: 0.5, borderColor: line, paddingTop: 9, fontSize: 7.5, color: muted, flexDirection: "row", justifyContent: "space-between" },
});

const unitPrice = new Intl.NumberFormat("nl-NL", { style: "currency", currency: "EUR", minimumFractionDigits: 2, maximumFractionDigits: 4 });
const euro = (cents: number) => formatEuro(cents / 100);
const spacedIban = (iban: string) => iban.replace(/(.{4})(?=.)/g, "$1 ");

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

function InvoicePdf({ data, logo }: { data: InvoiceDocumentData; logo: Buffer | null }) {
  const { invoice, lines, parties, creditedNumber } = data;
  const { company, customer } = parties;
  const amounts = lines.map(toAmountLine);
  const totals = calculateTotals(amounts);
  const isCredit = invoice.creditsInvoiceId !== null;
  const title = isCredit ? "Creditfactuur" : "Factuur";
  const number = invoice.number ?? "Concept";

  return (
    <Document title={`${title} ${number}`} author={company.name} language="nl">
      <Page size="A4" style={styles.page}>
        <View style={styles.row}>
          <View style={{ width: 230 }}>
            {/* eslint-disable-next-line jsx-a11y/alt-text -- een pdf-afbeelding kent geen alt */}
            {logo ? <Image src={{ data: logo, format: "png" }} style={styles.logo} /> : <Text style={{ fontSize: 14, fontWeight: 600 }}>{company.name}</Text>}
          </View>
          <View style={{ width: 220, alignItems: "flex-end" }}>
            <Text style={styles.title}>{title}</Text>
            {!invoice.number && <Text style={styles.label}>Concept, nog niet geldig</Text>}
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
            <MetaRow label="Factuurnummer" value={number} />
            <MetaRow label="Factuurdatum" value={formatDate(invoice.invoiceDate, "long")} />
            {invoice.deliveryDate ? <MetaRow label="Leverdatum" value={formatDate(invoice.deliveryDate, "long")} /> : null}
            {!isCredit && <MetaRow label="Vervaldatum" value={formatDate(invoice.dueDate, "long")} />}
            {creditedNumber ? <MetaRow label="Credit op factuur" value={creditedNumber} /> : null}
            <MetaRow label="Klantnummer" value={customer.number} />
            {invoice.reference ? <MetaRow label="Uw referentie" value={invoice.reference} /> : null}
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
            <Text>{isCredit ? "Totaal credit" : "Te betalen"}</Text>
            <Text>{euro(totals.incl)}</Text>
          </View>
        </View>

        {invoice.notes ? <Text style={styles.text}>{invoice.notes}</Text> : null}
        {(isCredit || totals.incl > 0) && <Text style={styles.text}>
          {isCredit
            ? "Dit bedrag verrekenen we met de openstaande factuur of betalen we aan u terug."
            : `Graag ${euro(totals.incl)} uiterlijk ${formatDate(invoice.dueDate, "long")} overmaken naar ${spacedIban(company.iban) || "(IBAN ontbreekt)"} ten name van ${company.accountHolder || company.name}, onder vermelding van ${number}.`}
        </Text>}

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

export async function renderInvoicePdf(data: InvoiceDocumentData) {
  const { logoId } = data.parties.company;
  // Zonder logobestand blijft de factuur bruikbaar: dan staat de bedrijfsnaam bovenaan.
  const logo = logoId
    ? await readImage("logo", logoId, "groot").catch((error) => {
        console.error("Logo lezen mislukt", error);
        return null;
      })
    : null;
  return renderToBuffer(<InvoicePdf data={data} logo={logo} />);
}
