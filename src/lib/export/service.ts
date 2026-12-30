import "server-only";

import { and, desc, eq, gt, isNull, lte, or } from "drizzle-orm";

import { db } from "@/db";
import { administrationExport, organization } from "@/db/schema";
import { formatDate, formatMoment, today } from "@/lib/dates";
import { pdfFilename, spacedIban } from "@/lib/document-pdf";
import { readImage } from "@/lib/images";
import { getInvoiceDocument } from "@/lib/invoice-data";
import { renderInvoicePdf } from "@/lib/invoice-pdf";
import { getQuoteDocument } from "@/lib/quote-data";
import { renderQuotePdf } from "@/lib/quote-pdf";
import { getSettings } from "@/lib/settings";

import { countExportDocuments, type DocumentRef, readAdministration } from "./data";
import { toCsv, toExcel } from "./sheets";
import { type ZipEntry, zipStream } from "./zip";

/**
 * De administratie van één bedrijf als zipbestand. Het bestand wordt gemaakt terwijl het wordt gedownload
 * en nergens bewaard, zodat er geen kopieën met klantgegevens op de server achterblijven.
 */

type Export = typeof administrationExport.$inferSelect;

/** Zonder teken van leven binnen deze tijd is de download afgebroken. */
const STALE_MS = 60_000;
const START_WITHIN_MS = 5 * 60_000;
const HEARTBEAT_MS = 2000;
/** Pdf's maken kost rekenkracht, dus niet te veel bedrijven tegelijk. */
const MAX_RUNNING = 3;
/** Een zipbestand kan zonder uitbreiding niet meer dan 65.535 bestanden bevatten. */
const MAX_DOCUMENTS = 60_000;

export const periodLabel = (year: number | null) => (year === null ? "Alles" : String(year));

const isAlive = (row: Pick<Export, "status" | "updatedAt">) => row.status === "running" && Date.now() - row.updatedAt.getTime() < STALE_MS;

/** De laatste downloads, voor het bedrijf zelf en voor Beheer. */
export async function listExports(organizationId: string) {
  const rows = await db.select().from(administrationExport).where(eq(administrationExport.organizationId, organizationId)).orderBy(desc(administrationExport.createdAt)).limit(50);
  return rows.map((row) => ({
    id: row.id,
    createdAt: row.createdAt.getTime(),
    createdLabel: formatMoment(row.createdAt),
    period: periodLabel(row.year),
    status: row.status === "running" && !isAlive(row) ? ("failed" as const) : row.status,
    byPlatform: row.byPlatform,
    reason: row.reason,
    createdByName: row.createdByName,
    documents: row.documents,
    documentsDone: row.documentsDone,
    documentsFailed: row.documentsFailed,
    sizeBytes: row.sizeBytes,
  }));
}
export type ExportRow = Awaited<ReturnType<typeof listExports>>[number];

/** Alleen een eigen download die is afgebroken of mislukt. */
export async function deleteFailedExport(organizationId: string, id: string) {
  const removed = await db
    .delete(administrationExport)
    .where(
      and(
        eq(administrationExport.id, id),
        eq(administrationExport.organizationId, organizationId),
        eq(administrationExport.byPlatform, false),
        or(eq(administrationExport.status, "failed"), and(eq(administrationExport.status, "running"), lte(administrationExport.updatedAt, new Date(Date.now() - STALE_MS)))),
      ),
    )
    .returning({ id: administrationExport.id });
  return removed.length > 0;
}

type StartResult = { ok: true; id: string; organizationName: string } | { ok: false; message: string };

/** Legt de download vast. Daarna haalt de browser het bestand op via /api/administratie. */
export async function startExport(input: { organizationId: string; year: number | null; user: { id: string; name: string }; platformReason?: string }): Promise<StartResult> {
  const documents = await countExportDocuments(input.organizationId, input.year);
  if (documents > MAX_DOCUMENTS) return { ok: false, message: "Dit zijn te veel documenten voor één bestand. Download elk jaar apart." };
  return db.transaction(async (tx): Promise<StartResult> => {
    // Vergrendeld, zodat twee keer klikken niet twee downloads geeft.
    const [found] = await tx.select({ name: organization.name }).from(organization).where(eq(organization.id, input.organizationId)).for("update");
    if (!found) return { ok: false, message: "Dit bedrijf bestaat niet meer." };
    const running = await tx
      .select({ organizationId: administrationExport.organizationId })
      .from(administrationExport)
      .where(and(eq(administrationExport.status, "running"), gt(administrationExport.updatedAt, new Date(Date.now() - STALE_MS))));
    if (running.some((row) => row.organizationId === input.organizationId)) return { ok: false, message: "Er loopt al een download. Wacht tot die klaar is, of probeer het over een minuut opnieuw." };
    if (running.length >= MAX_RUNNING) return { ok: false, message: "Het is even druk met downloads. Probeer het over een paar minuten opnieuw." };
    const [row] = await tx
      .insert(administrationExport)
      .values({
        organizationId: input.organizationId,
        year: input.year,
        documents,
        byPlatform: input.platformReason !== undefined,
        reason: input.platformReason ?? "",
        createdBy: input.user.id,
        createdByName: input.user.name,
      })
      .returning({ id: administrationExport.id });
    return { ok: true, id: row.id, organizationName: found.name };
  });
}

export async function findExport(id: string) {
  const [row] = await db
    .select({ row: administrationExport, organization: { id: organization.id, name: organization.name } })
    .from(administrationExport)
    .innerJoin(organization, eq(organization.id, administrationExport.organizationId))
    .where(eq(administrationExport.id, id));
  return row ?? null;
}

/** Een download is van degene die hem startte, en kan maar één keer worden opgehaald. */
export async function claimExport(id: string, userId: string) {
  const claimed = await db
    .update(administrationExport)
    .set({ startedAt: new Date(), updatedAt: new Date() })
    .where(
      and(
        eq(administrationExport.id, id),
        eq(administrationExport.createdBy, userId),
        isNull(administrationExport.startedAt),
        gt(administrationExport.createdAt, new Date(Date.now() - START_WITHIN_MS)),
      ),
    )
    .returning({ id: administrationExport.id });
  return claimed.length > 0;
}

async function renderDocument(owner: { id: string; name: string }, { kind, id }: DocumentRef) {
  if (kind === "invoice") {
    const data = await getInvoiceDocument(owner, id);
    return data && renderInvoicePdf(data);
  }
  const data = await getQuoteDocument(owner, id);
  return data && renderQuotePdf(data);
}

/** Geeft elk bestand een eigen naam, ook op een computer die geen verschil ziet tussen hoofd- en kleine letters. */
function uniqueNames() {
  const used = new Set<string>();
  return (folder: string, file: string) => {
    const dot = file.lastIndexOf(".");
    let name = `${folder}/${file}`;
    for (let count = 2; used.has(name.toLowerCase()); count++) name = `${folder}/${file.slice(0, dot)}-${count}${file.slice(dot)}`;
    used.add(name.toLowerCase());
    return name;
  };
}

type Progress = { documentsDone: number; documentsFailed: number };

async function* createEntries(row: Export, owner: { id: string; name: string }, progress: Progress): AsyncGenerator<ZipEntry> {
  const [{ sheets, documents, productImages }, settings] = await Promise.all([readAdministration(owner.id, row.year), getSettings(owner)]);
  const missing: string[] = [];
  const nameOf = uniqueNames();
  let savedAt = Date.now();

  yield { name: "administratie.xlsx", data: await toExcel(sheets) };
  for (const sheet of sheets) yield { name: `csv/${sheet.file}.csv`, data: toCsv(sheet) };

  for (const document of documents) {
    const folder = document.kind === "invoice" ? "facturen" : "offertes";
    try {
      const pdf = await renderDocument(owner, document);
      if (pdf) yield { name: nameOf(`${folder}/${document.year}`, pdfFilename(document.number)), data: pdf };
    } catch (error) {
      // Eén kapot document mag niet de hele administratie tegenhouden. Het staat wel in Leesmij.txt en in het overzicht.
      console.error(`Pdf van ${folder} ${document.id} maken voor de back-up mislukt`, error);
      missing.push(`${document.kind === "invoice" ? "Factuur" : "Offerte"} ${document.number}`);
      progress.documentsFailed++;
    }
    progress.documentsDone++;
    if (Date.now() - savedAt > HEARTBEAT_MS) {
      savedAt = Date.now();
      await db.update(administrationExport).set({ ...progress, updatedAt: new Date() }).where(eq(administrationExport.id, row.id));
    }
  }

  if (row.year === null) {
    const images = [
      ...(settings.logoId ? [{ kind: "logo" as const, imageId: settings.logoId, folder: "afbeeldingen", file: "logo.png", label: "Het logo" }] : []),
      ...productImages.map(({ number, imageId }) => ({ kind: "producten" as const, imageId, folder: "afbeeldingen/producten", file: `${number.replace(/[^A-Za-z0-9_-]/g, "-")}.webp`, label: `Afbeelding van product ${number}` })),
    ];
    for (const image of images) {
      const data = await readImage(image.kind, image.imageId, "groot").catch((error) => {
        console.error("Afbeelding voor de back-up niet gevonden", error);
        return null;
      });
      if (data) yield { name: nameOf(image.folder, image.file), data };
      else missing.push(image.label);
    }
  }

  yield { name: "Leesmij.txt", data: Buffer.from(readme(row, settings, missing), "utf8") };
}

function readme(row: Export, settings: Awaited<ReturnType<typeof getSettings>>, missing: string[]) {
  const company = [
    settings.companyName,
    settings.street,
    [settings.zipCode, settings.city].filter(Boolean).join(" "),
    settings.cocNumber && `KVK ${settings.cocNumber}`,
    settings.vatNumber && `Btw-nummer ${settings.vatNumber}`,
    settings.iban && `IBAN ${spacedIban(settings.iban)}`,
  ].filter(Boolean);
  const lines = [
    `Administratie van ${settings.companyName}`,
    `Gemaakt met weFactly op ${formatDate(today(), "long")}`,
    `Periode: ${row.year === null ? "alles" : `het jaar ${row.year}`}`,
    "",
    ...company,
    "",
    "WAT ZIT ERIN",
    "",
    "administratie.xlsx  Alles in één Excel-bestand, met een tabblad per onderdeel",
    "csv                 Dezelfde gegevens als losse bestanden, om in een ander programma te laden",
    "facturen            Alle definitieve facturen en creditfacturen als pdf, per jaar",
    "offertes            Alle verstuurde offertes als pdf, per jaar",
    ...(row.year === null ? ["afbeeldingen        Je logo en de afbeeldingen van je producten"] : []),
    "",
    "GOED OM TE WETEN",
    "",
    "- Concepten staan wel in Excel, maar hebben geen pdf.",
    "- De status en het openstaande bedrag van een factuur zijn die van de dag waarop dit bestand is gemaakt.",
    ...(row.year === null
      ? []
      : [
          "- Klanten en producten staan er allemaal in, ook als ze dit jaar niet zijn gebruikt.",
          `- Betalingen zijn gekozen op de dag van betalen. Er kunnen dus betalingen bij staan van facturen uit een ander jaar.`,
        ]),
    "- De Belastingdienst vraagt je om je administratie minstens 7 jaar te bewaren.",
    "- In dit bestand staan persoonsgegevens van je klanten. Bewaar het op een veilige plek.",
    "- Dit bestand is bedoeld om te bewaren en te bekijken. Je kunt het niet terugzetten in weFactly.",
    ...(missing.length > 0 ? ["", "LET OP: DIT ONTBREEKT", "", "Deze bestanden konden niet worden gemaakt:", ...missing.map((item) => `- ${item}`)] : []),
  ];
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}

export function exportFileName(row: Export, name: string) {
  const company = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "bedrijf";
  return `administratie-${company}-${row.year ?? "alles"}-${today()}.zip`.toLowerCase();
}

/** Maakt het bestand en houdt bij hoe ver het is. Stopt vanzelf als de browser de download afbreekt. */
export async function* streamExport(row: Export, owner: { id: string; name: string }): AsyncGenerator<Uint8Array> {
  const progress: Progress = { documentsDone: 0, documentsFailed: 0 };
  let sizeBytes = 0;
  let isDone = false;
  try {
    for await (const chunk of zipStream(createEntries(row, owner, progress))) {
      sizeBytes += chunk.length;
      yield chunk;
    }
    isDone = true;
  } finally {
    await db
      .update(administrationExport)
      .set({ ...progress, sizeBytes, status: isDone ? "done" : "failed", updatedAt: new Date() })
      .where(eq(administrationExport.id, row.id));
  }
}
