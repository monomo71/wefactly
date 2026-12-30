import { z } from "zod";

import { pdfResponse } from "@/lib/document-pdf";
import { readSentAttachment } from "@/lib/mail/log";
import { requireOrganization } from "@/lib/session";

/** De pdf precies zoals die is gemaild. */
export async function GET(_request: Request, { params }: { params: Promise<{ mailId: string }> }) {
  const { organization } = await requireOrganization();
  const mailId = z.uuid().safeParse((await params).mailId);
  const attachment = mailId.success ? await readSentAttachment(organization.id, mailId.data) : null;
  if (!attachment) return new Response("Deze bijlage bestaat niet.", { status: 404 });
  return pdfResponse(attachment.content, attachment.name.replace(/\.pdf$/, ""));
}
