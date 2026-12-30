import "server-only";

import { and, count, eq, gt } from "drizzle-orm";

import { db } from "@/db";
import { mailMessage, user as userTable } from "@/db/schema";
import type { Access } from "@/lib/access";
import { appUrl, getMailAccount } from "@/lib/mail/account";
import { logMail } from "@/lib/mail/log";
import { MailError } from "@/lib/mail/mail-error";
import { type OutgoingMail, sendMail } from "@/lib/mail/send";
import { composeMail } from "@/lib/mail/template-store";
import { getDefinition, type PlaceholderValues, type TemplateKind } from "@/lib/mail/templates";

/** Mails die weFactly zelf verstuurt. */

const MAX_INVITATIONS_PER_DAY = 25;
const firstName = (name: string) => name.trim().split(/\s+/)[0];

/** Voor mails op de achtergrond: een fout komt in het logboek. Geeft terug of de mail is verstuurd. */
async function sendInBackground(mail: OutgoingMail) {
  if (!(await getMailAccount(null))) return false;
  try {
    await sendMail(null, mail);
    return true;
  } catch (error) {
    if (!(error instanceof MailError)) throw error;
    console.error(`Mail "${mail.subject}" is niet verstuurd: ${error.message}`);
    return false;
  }
}

/** Stelt de mail samen uit de tekst die in Beheer is ingesteld. */
async function sendTemplate(kind: TemplateKind, user: { name: string; email: string }, url?: string, values: PlaceholderValues = {}) {
  const { button } = getDefinition(kind);
  return sendInBackground({
    to: [user.email],
    ...(await composeMail(null, kind, { gebruiker: firstName(user.name), ...values })),
    link: url && button ? { label: button, url } : undefined,
  });
}

export const sendPasswordMail = async (user: { name: string; email: string }, url: string) => void (await sendTemplate("password", user, url));
export const sendPasswordChangedMail = async (user: { name: string; email: string }) => void (await sendTemplate("passwordChanged", user));
export const sendVerificationMail = async (user: { name: string; email: string }, url: string) => void (await sendTemplate("verification", user, url));

const accessTemplates = { paused: "organizationPaused", blocked: "organizationBlocked", open: "organizationReopened" } as const;

/** Aan een eigenaar van een bedrijf dat is gepauzeerd, geblokkeerd of weer geopend. */
export const sendAccessMail = (owner: { name: string; email: string }, access: Access, values: { organisatie: string; reden: string }) =>
  sendTemplate(accessTemplates[access], owner, access === "blocked" ? undefined : appUrl(), values);

/** Aan een eigenaar van een bedrijf waarvan de beheerder van weFactly de administratie downloadt. */
export const sendExportMail = (owner: { name: string; email: string }, values: { organisatie: string; periode: string; reden: string }) =>
  sendTemplate("organizationExported", owner, undefined, values);

type Person = { name: string; email: string };
type DeletionValues = { organisatie: string; reden: string; einddatum: string };

/** Aan een eigenaar van een bedrijf dat wordt of is verwijderd. */
export const sendDeletionMail = (owner: Person, values: DeletionValues) => sendTemplate("deletionAnnounced", owner, appUrl(), values);
export const sendDeletionReminderMail = (owner: Person, values: DeletionValues & { dagen: string }) => sendTemplate("deletionReminder", owner, appUrl(), values);
export const sendDeletionCanceledMail = (owner: Person, values: { organisatie: string }) => sendTemplate("deletionCanceled", owner, appUrl(), values);
export const sendDeletedMail = (owner: Person, values: { organisatie: string; "back-upregel": string }) => sendTemplate("deletionDone", owner, undefined, values);
/** Aan een beheerder van weFactly, als de einddatum is bereikt. */
export const sendDeletionReadyMail = (admin: Person, values: DeletionValues) => sendTemplate("deletionReady", admin, `${appUrl()}/beheer`, values);

type PlanValues = { organisatie: string; pakket: string; bedrag: string };
const planUrl = () => `${appUrl()}/instellingen/pakket`;
/** Aan een eigenaar van een bedrijf met een betaald pakket. */
export const sendPlanRenewalMail = (owner: Person, values: PlanValues & { verlengdatum: string }) => sendTemplate("planRenewal", owner, planUrl(), values);
export const sendPlanReminderMail = (owner: Person, values: PlanValues & { einddatum: string }) => sendTemplate("planReminder", owner, planUrl(), values);
export const sendPlanFailedMail = (owner: Person, values: PlanValues & { gevolg: string }) => sendTemplate("planFailed", owner, planUrl(), values);

/** Aan alle beheerders van weFactly. */
export async function sendBackupFailedMail(problem: string, lastGood: string) {
  const admins = await db.select({ name: userTable.name, email: userTable.email }).from(userTable).where(eq(userTable.role, "admin"));
  for (const admin of admins) await sendTemplate("backupFailed", admin, `${appUrl()}/beheer/back-ups`, { probleem: problem, "laatste back-up": lastGood });
}

/** Gooit een MailError als het niet lukt, zodat de link nog zelf kan worden doorgestuurd. */
export async function sendInvitationMail(
  invitation: { id: string; email: string },
  organization: { id: string; name: string },
  inviter: { id: string; name: string },
) {
  // Begrensd, zodat niemand de mail van weFactly kan gebruiken om veel onbekenden te mailen.
  const [{ total }] = await db
    .select({ total: count() })
    .from(mailMessage)
    .where(and(eq(mailMessage.organizationId, organization.id), eq(mailMessage.kind, "invitation"), gt(mailMessage.sentAt, new Date(Date.now() - 24 * 60 * 60 * 1000))));
  if (total >= MAX_INVITATIONS_PER_DAY) throw new MailError(`Je kunt ${MAX_INVITATIONS_PER_DAY} uitnodigingen per dag mailen. Stuur de link zelf door.`);

  const { subject, text } = await composeMail(null, "invitation", { uitnodiger: inviter.name, organisatie: organization.name });
  const delivery = await sendMail(null, {
    to: [invitation.email],
    subject,
    text,
    link: { label: getDefinition("invitation").button ?? "", url: `${appUrl()}/uitnodiging/${invitation.id}` },
  });
  // De link zelf komt niet in het logboek: daarmee kan iemand de uitnodiging gebruiken.
  await logMail({
    organizationId: organization.id,
    kind: "invitation",
    fromAddress: delivery.from,
    recipients: invitation.email,
    subject,
    body: text,
    messageId: delivery.messageId,
    serverResponse: delivery.response,
    sentBy: inviter.id,
    sentByName: inviter.name,
  });
}
