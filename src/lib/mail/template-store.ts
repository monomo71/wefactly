import "server-only";

import { readFile } from "node:fs/promises";
import path from "node:path";
import { and, eq, isNull } from "drizzle-orm";
import sharp from "sharp";
import { z } from "zod";

import { db } from "@/db";
import { mailStyle, mailTemplate, organization } from "@/db/schema";
import { type FormResult, invalid } from "@/lib/form-result";
import { readImage } from "@/lib/images";
import type { MailOwner } from "@/lib/mail/account";
import type { MailLayout } from "@/lib/mail/layout";
import {
  defaultMailStyle,
  fillSubject,
  fillTemplate,
  getDefinition,
  type MailStyle,
  type MailTemplateView,
  type PlaceholderValues,
  type TemplateKind,
  templateKinds,
  templateSchema,
} from "@/lib/mail/templates";
import { getSettings } from "@/lib/settings";

const scopeOf = (owner: MailOwner) => (owner === null ? "platform" : "organization");
const ofOwner = (table: typeof mailTemplate | typeof mailStyle, owner: MailOwner) => (owner === null ? isNull(table.organizationId) : eq(table.organizationId, owner));

export async function getTemplates(owner: MailOwner): Promise<MailTemplateView[]> {
  const rows = await db.select().from(mailTemplate).where(ofOwner(mailTemplate, owner));
  return templateKinds
    .filter((kind) => getDefinition(kind).scope === scopeOf(owner))
    .map((kind) => {
      const { subject, body } = rows.find((row) => row.kind === kind) ?? getDefinition(kind);
      return { kind, subject, body, isCustom: rows.some((row) => row.kind === kind) };
    });
}

/** Onderwerp en tekst, met de invulwoorden ingevuld. */
export async function composeMail(owner: MailOwner, kind: TemplateKind, values: PlaceholderValues) {
  const [row] = await db
    .select()
    .from(mailTemplate)
    .where(and(ofOwner(mailTemplate, owner), eq(mailTemplate.kind, kind)));
  const { subject, body } = row ?? getDefinition(kind);
  return { subject: fillSubject(subject, values), text: fillTemplate(body, values) };
}

export async function saveTemplate(owner: MailOwner, kind: string, values: Record<string, FormDataEntryValue>): Promise<FormResult> {
  const known = z.enum(templateKinds as [TemplateKind, ...TemplateKind[]]).safeParse(kind);
  if (!known.success || getDefinition(known.data).scope !== scopeOf(owner)) return { ok: false, message: "Deze mail bestaat niet." };
  const parsed = templateSchema(known.data).safeParse(values);
  if (!parsed.success) return invalid(parsed.error);

  const standard = getDefinition(known.data);
  if (parsed.data.subject === standard.subject && parsed.data.body === standard.body) {
    // Zonder eigen tekst krijgt dit bedrijf ook latere verbeteringen van de standaardtekst.
    await db.delete(mailTemplate).where(and(ofOwner(mailTemplate, owner), eq(mailTemplate.kind, known.data)));
    return { ok: true };
  }
  await db
    .insert(mailTemplate)
    .values({ organizationId: owner, kind: known.data, ...parsed.data })
    .onConflictDoUpdate({ target: [mailTemplate.organizationId, mailTemplate.kind], set: { ...parsed.data, updatedAt: new Date() } });
  return { ok: true };
}

export async function getMailStyle(owner: MailOwner): Promise<MailStyle> {
  const [row] = await db.select().from(mailStyle).where(ofOwner(mailStyle, owner));
  if (!row) return defaultMailStyle;
  return { accentColor: row.accentColor, backgroundColor: row.backgroundColor, showLogo: row.showLogo };
}

const color = z.string().trim().toLowerCase().regex(/^#[0-9a-f]{6}$/, "Vul een kleur in, bijvoorbeeld #1a73e8.");
const styleSchema = z.object({ accentColor: color, backgroundColor: color });

export async function saveMailStyle(owner: MailOwner, values: Record<string, FormDataEntryValue>): Promise<FormResult> {
  const parsed = styleSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error);
  const row = { ...parsed.data, showLogo: "showLogo" in values };
  await db
    .insert(mailStyle)
    .values({ organizationId: owner, ...row })
    .onConflictDoUpdate({ target: mailStyle.organizationId, set: { ...row, updatedAt: new Date() } });
  return { ok: true };
}

/** Naam, logo en voettekst van de afzender. */
export async function getMailSender(owner: MailOwner) {
  if (owner === null) return { name: "weFactly", logoId: null, footer: [] };
  const [found] = await db.select({ id: organization.id, name: organization.name }).from(organization).where(eq(organization.id, owner));
  const settings = await getSettings(found);
  const line = (...parts: string[]) => parts.filter(Boolean).join(" | ");
  return {
    name: settings.companyName,
    logoId: settings.logoId,
    footer: [
      line(settings.companyName, settings.street, [settings.zipCode, settings.city].filter(Boolean).join(" ")),
      line(settings.phone || settings.mobile, settings.email, settings.website),
      line(settings.cocNumber && `KVK ${settings.cocNumber}`, settings.vatNumber && `Btw ${settings.vatNumber}`),
    ].filter(Boolean),
  };
}

/** Het logo in mails van weFactly zelf. */
export const platformLogo = { url: "/logo/logo-mail.png", read: () => readFile(path.join(process.cwd(), "public/logo/logo-mail.png")) };

/** Logo als bijlage in de mail, zodat het ook zichtbaar is als weFactly niet op internet staat. */
async function loadLogo(read: () => Promise<Buffer>) {
  try {
    const content = await read();
    const { width = 1, height = 1 } = await sharp(content).metadata();
    const scale = Math.min(1, 220 / width, 64 / height);
    return { content, width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
  } catch (error) {
    // Zonder logo is de mail nog steeds goed: dan staat de naam er.
    console.error("Logo voor de mail niet gevonden", error);
    return null;
  }
}

export async function getMailLayout(owner: MailOwner): Promise<{ layout: MailLayout; logo: Buffer | null }> {
  const [style, sender] = await Promise.all([getMailStyle(owner), getMailSender(owner)]);
  const { logoId } = sender;
  const read = owner === null ? platformLogo.read : logoId ? () => readImage("logo", logoId, "groot") : null;
  const logo = style.showLogo && read ? await loadLogo(read) : null;
  return {
    layout: {
      accentColor: style.accentColor,
      backgroundColor: style.backgroundColor,
      name: sender.name,
      logo: logo && { src: "cid:logo", width: logo.width, height: logo.height },
      footer: sender.footer,
    },
    logo: logo?.content ?? null,
  };
}
