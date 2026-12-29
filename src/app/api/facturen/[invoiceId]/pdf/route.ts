import { z } from "zod";

import { getInvoiceDocument } from "@/lib/invoice-data";
import { renderInvoicePdf } from "@/lib/invoice-pdf";
import { requireOrganization } from "@/lib/session";

export async function GET(_request: Request, { params }: { params: Promise<{ invoiceId: string }> }) {
  const { organization } = await requireOrganization();
  const invoiceId = z.uuid().safeParse((await params).invoiceId);
  const data = invoiceId.success ? await getInvoiceDocument(organization, invoiceId.data) : null;
  if (!data) return new Response("Deze factuur bestaat niet.", { status: 404 });

  const fileName = (data.invoice.number ?? "concept-factuur").replace(/[^A-Za-z0-9_-]/g, "-");
  return new Response(new Uint8Array(await renderInvoicePdf(data)), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${fileName}.pdf"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
