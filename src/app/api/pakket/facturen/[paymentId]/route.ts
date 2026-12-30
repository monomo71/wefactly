import { z } from "zod";

import { getPlanInvoice } from "@/lib/billing/subscriptions";
import { pdfResponse } from "@/lib/document-pdf";
import { getInvoiceDocument } from "@/lib/invoice-data";
import { renderInvoicePdf } from "@/lib/invoice-pdf";
import { requireOrganization } from "@/lib/session";

/** De factuur van weFactly voor een pakket. Die staat in een ander bedrijf, dus alleen via een eigen betaling te openen. */
export async function GET(_request: Request, { params }: { params: Promise<{ paymentId: string }> }) {
  const { organization } = await requireOrganization();
  const paymentId = z.uuid().safeParse((await params).paymentId);
  const found = paymentId.success ? await getPlanInvoice(organization.id, paymentId.data) : null;
  const data = found && (await getInvoiceDocument(found.seller, found.invoiceId));
  if (!data) return new Response("Deze factuur bestaat niet.", { status: 404 });
  return pdfResponse(await renderInvoicePdf(data), data.invoice.number ?? "factuur");
}
