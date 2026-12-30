import "server-only";

import { and, eq } from "drizzle-orm";

import { db, type Reader } from "@/db";
import { numberSequence, organizationSettings } from "@/db/schema";
import { currentYear, defaultSequences, formatNumber, sequenceKinds, type SequenceFormat, type SequenceKind } from "@/lib/numbering";

export async function getSettings(organization: { id: string; name: string }, from: Reader = db) {
  const [row] = await from.select().from(organizationSettings).where(eq(organizationSettings.organizationId, organization.id));
  return (
    row ?? {
      companyName: organization.name,
      email: "",
      phone: "",
      mobile: "",
      website: "",
      street: "",
      zipCode: "",
      city: "",
      country: "NL",
      cocNumber: "",
      vatNumber: "",
      iban: "",
      accountHolder: "",
      logoId: null,
      logoSize: "medium" as const,
      defaultVatRate: 21,
      paymentTermDays: 14,
      quoteValidDays: 30,
    }
  );
}

export async function getSequences(organizationId: string): Promise<Record<SequenceKind, SequenceFormat>> {
  const rows = await db.select().from(numberSequence).where(eq(numberSequence.organizationId, organizationId));
  const year = currentYear();
  return Object.fromEntries(
    sequenceKinds.map((kind) => {
      const row = rows.find((item) => item.kind === kind);
      if (!row) return [kind, defaultSequences[kind]];
      const { prefix, includeYear, digits } = row;
      return [kind, { prefix, includeYear, digits, nextNumber: includeYear && row.year !== year ? 1 : row.nextNumber }];
    }),
  ) as Record<SequenceKind, SequenceFormat>;
}

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Geeft het volgende vrije nummer uit. Moet binnen dezelfde transactie als het opslaan gebeuren:
 * de reeks blijft tot dan vergrendeld, zodat twee gebruikers nooit hetzelfde nummer krijgen.
 */
export async function takeNextNumber(
  tx: Transaction,
  organizationId: string,
  kind: SequenceKind,
  isTaken: (number: string) => Promise<boolean>,
) {
  const year = currentYear();
  const where = and(eq(numberSequence.organizationId, organizationId), eq(numberSequence.kind, kind));
  await tx.insert(numberSequence).values({ organizationId, kind, year, ...defaultSequences[kind] }).onConflictDoNothing();
  const [sequence] = await tx.select().from(numberSequence).where(where).for("update");

  let value = sequence.includeYear && sequence.year !== year ? 1 : sequence.nextNumber;
  while (await isTaken(formatNumber(sequence, year, value))) value += 1;

  await tx.update(numberSequence).set({ nextNumber: value + 1, year }).where(where);
  return formatNumber(sequence, year, value);
}
