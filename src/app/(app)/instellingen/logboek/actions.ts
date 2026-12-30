"use server";

import { z } from "zod";

import { getMailLogEntry, type MailLogEntry } from "@/lib/mail/log";
import { requireOrganization } from "@/lib/session";

export async function loadLogEntry(id: string): Promise<MailLogEntry | null> {
  const { organization } = await requireOrganization();
  return z.uuid().safeParse(id).success ? getMailLogEntry(organization.id, id) : null;
}
