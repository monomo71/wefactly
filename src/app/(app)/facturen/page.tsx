import type { Metadata } from "next";
import { and, asc, desc, eq } from "drizzle-orm";

import { db } from "@/db";
import { customer, invoice, invoiceLine, product, productUnit } from "@/db/schema";
import { today } from "@/lib/dates";
import { toAmountLine } from "@/lib/invoice";
import { formatPriceInput, formatQuantity } from "@/lib/price";
import { requireOrganization } from "@/lib/session";
import { getSettings } from "@/lib/settings";

import { InvoicesView } from "./invoices-view";

export const metadata: Metadata = { title: "Facturen" };

export default async function InvoicesPage() {
  const { organization } = await requireOrganization();
  const [invoices, draftLines, customers, products, units, settings] = await Promise.all([
    db
      .select({ invoice, customerName: customer.name })
      .from(invoice)
      .innerJoin(customer, and(eq(customer.id, invoice.customerId), eq(customer.organizationId, invoice.organizationId)))
      .where(eq(invoice.organizationId, organization.id))
      .orderBy(desc(invoice.createdAt)),
    db
      .select({ line: invoiceLine })
      .from(invoiceLine)
      .innerJoin(invoice, and(eq(invoice.id, invoiceLine.invoiceId), eq(invoice.organizationId, invoiceLine.organizationId)))
      .where(and(eq(invoiceLine.organizationId, organization.id), eq(invoice.status, "draft")))
      .orderBy(asc(invoiceLine.position)),
    db
      .select({ id: customer.id, number: customer.number, name: customer.name, paymentTermDays: customer.paymentTermDays })
      .from(customer)
      .where(eq(customer.organizationId, organization.id))
      .orderBy(asc(customer.name)),
    db
      .select({ product, unit: productUnit.name })
      .from(product)
      .leftJoin(productUnit, and(eq(productUnit.id, product.unitId), eq(productUnit.organizationId, product.organizationId)))
      .where(eq(product.organizationId, organization.id))
      .orderBy(asc(product.name)),
    db.select({ name: productUnit.name }).from(productUnit).where(eq(productUnit.organizationId, organization.id)).orderBy(asc(productUnit.name)),
    getSettings(organization),
  ]);

  const price = (item: { quantity: string; priceExcl: string; priceIncl: string; priceBasis: "excl" | "incl"; vatRate: number }) => {
    const amount = toAmountLine(item);
    return formatPriceInput({ excl: amount.priceExcl, incl: amount.priceIncl }, item.priceBasis);
  };
  const linesByInvoice = Map.groupBy(draftLines, ({ line }) => line.invoiceId);

  return (
    <InvoicesView
      today={today()}
      invoices={invoices.map(({ invoice: item, customerName }) => ({
        id: item.id,
        status: item.status,
        number: item.number,
        customerId: item.customerId,
        // Een definitieve factuur houdt de naam van toen.
        customerName: item.parties?.customer.name ?? customerName,
        creditsInvoiceId: item.creditsInvoiceId,
        invoiceDate: item.invoiceDate,
        deliveryDate: item.deliveryDate,
        paymentTermDays: item.paymentTermDays,
        dueDate: item.dueDate,
        reference: item.reference,
        notes: item.notes,
        totalExcl: Number(item.totalExcl),
        totalIncl: Number(item.totalIncl),
        settledOn: item.settledOn,
        settledBy: item.settledBy,
        lines: (linesByInvoice.get(item.id) ?? []).map(({ line }) => ({
          productId: line.productId,
          description: line.description,
          quantity: formatQuantity(Math.round(Number(line.quantity) * 100)),
          unit: line.unit,
          price: price(line),
          priceBasis: line.priceBasis,
          vatRate: String(line.vatRate),
        })),
      }))}
      customers={customers}
      products={products.map(({ product: item, unit }) => ({
        id: item.id,
        number: item.number,
        name: item.name,
        description: item.description,
        unit: unit ?? "",
        price: price({ ...item, quantity: "1" }),
        priceBasis: item.priceBasis,
        vatRate: item.vatRate,
      }))}
      units={units.map((unit) => unit.name)}
      defaults={{ vatRate: settings.defaultVatRate, paymentTermDays: settings.paymentTermDays }}
    />
  );
}
