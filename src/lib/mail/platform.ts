import "server-only";

import { and, count, eq, gt } from "drizzle-orm";

/** De app zelf. Op de hoofdpagina kan de openbare website staan. */
const appPage = () => `${appUrl()}/dashboard`;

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
/** Over inloggen in twee stappen: `event` is een hele zin. */
export const sendTwoFactorMail = async (user: { name: string; email: string }, event: string) => void (await sendTemplate("twoFactorChanged", user, undefined, { gebeurtenis: event }));
export const sendVerificationMail = async (user: { name: string; email: string }, url: string) => void (await sendTemplate("verification", user, url));

/** Aan iemand die zich op de website aanmeldt. Die naam is niet bekend. */
export const sendNewsletterConfirmMail = (email: string, url: string) => sendTemplate("newsletterConfirm", { name: "", email }, url);

const accessTemplates = { paused: "organizationPaused", blocked: "organizationBlocked", open: "organizationReopened" } as const;

/** Aan een eigenaar van een bedrijf dat is gepauzeerd, geblokkeerd of weer geopend. */
export const sendAccessMail = (owner: { name: string; email: string }, access: Access, values: { organisatie: string; reden: string }) =>
  sendTemplate(accessTemplates[access], owner, access === "blocked" ? undefined : appPage(), values);

/** Aan een eigenaar van een bedrijf waarvan de beheerder van weFactly de administratie downloadt. */
export const sendExportMail = (owner: { name: string; email: string }, values: { organisatie: string; periode: string; reden: string }) =>
  sendTemplate("organizationExported", owner, undefined, values);

type Person = { name: string; email: string };
type DeletionValues = { organisatie: string; reden: string; einddatum: string };

/** Aan een eigenaar van een bedrijf dat wordt of is verwijderd. */
export const sendDeletionMail = (owner: Person, values: DeletionValues) => sendTemplate("deletionAnnounced", owner, appPage(), values);
export const sendDeletionReminderMail = (owner: Person, values: DeletionValues & { dagen: string }) => sendTemplate("deletionReminder", owner, appPage(), values);
export const sendDeletionCanceledMail = (owner: Person, values: { organisatie: string }) => sendTemplate("deletionCanceled", owner, appPage(), values);
export const sendDeletedMail = (owner: Person, values: { organisatie: string; "back-upregel": string }) => sendTemplate("deletionDone", owner, undefined, values);
/** Aan een beheerder van weFactly, als de einddatum is bereikt. */
export const sendDeletionReadyMail = (admin: Person, values: DeletionValues) => sendTemplate("deletionReady", admin, `${appUrl()}/beheer`, values);

type PlanValues = { organisatie: string; pakket: string; bedrag: string };
const planUrl = () => `${appUrl()}/instellingen/pakket`;
/** Aan een eigenaar van een bedrijf met een betaald pakket. */
export const sendPlanRenewalMail = (owner: Person, values: PlanValues & { verlengdatum: string }) => sendTemplate("planRenewal", owner, planUrl(), values);
export const sendPlanReminderMail = (owner: Person, values: PlanValues & { einddatum: string }) => sendTemplate("planReminder", owner, planUrl(), values);
export const sendPlanFailedMail = (owner: Person, values: PlanValues & { gevolg: string }) => sendTemplate("planFailed", owner, planUrl(), values);

const getAdmins = () => db.select({ name: userTable.name, email: userTable.email }).from(userTable).where(eq(userTable.role, "admin"));

type TicketValues = { organisatie: string; ticket: string; onderwerp: string; bericht: string };
/** Aan alle beheerders van weFactly. */
export async function sendTicketReceivedMail(id: string, values: TicketValues & { soort: string }) {
  for (const admin of await getAdmins()) await sendTemplate("ticketReceived", admin, `${appUrl()}/beheer/tickets?bekijk=${id}`, values);
}
/** Aan wie het ticket heeft gemaakt. */
export const sendTicketReplyMail = (person: Person, id: string, values: TicketValues) => sendTemplate("ticketReply", person, `${appUrl()}/hulp?bekijk=${id}`, values);

/** Een bericht uit het contactformulier. Beantwoorden gaat rechtstreeks naar de bezoeker. */
export const sendContactMail = (to: string, { name, email, message }: Person & { message: string }) =>
  sendInBackground({ to: [to], replyTo: email, subject: `Bericht via de website van ${name}`, text: `Naam: ${name}\nE-mail: ${email}\n\n${message}\n\nDit bericht komt van het contactformulier. Beantwoord je deze mail, dan gaat je antwoord naar ${email}.` });

/** Aan een eigenaar van een bedrijf waar lang niemand heeft ingelogd. */
export const sendInactiveMail = (owner: Person, values: { organisatie: string; "laatst actief": string; "reageren tot": string }) => sendTemplate("inactive", owner, appPage(), values);
/** Aan alle beheerders van weFactly. Geeft terug of het bij iemand is aangekomen. */
export async function sendInactiveListMail(companies: string) {
  let isSent = false;
  for (const admin of await getAdmins()) isSent = (await sendTemplate("inactiveList", admin, `${appUrl()}/beheer`, { bedrijven: companies })) || isSent;
  return isSent;
}

/** Aan alle beheerders van weFactly. */
export async function sendBackupFailedMail(problem: string, lastGood: string) {
  const admins = await getAdmins();
  for (const admin of admins) await sendTemplate("backupFailed", admin, `${appUrl()}/beheer/back-ups`, { probleem: problem, "laatste back-up": lastGood });
}

/** Aan alle beheerders van weFactly. Geven terug of het bij iemand is aangekomen. */
async function sendMonitor(kind: "monitorProblem" | "monitorSolved", values: PlaceholderValues) {
  let isSent = false;
  for (const admin of await getAdmins()) isSent = (await sendTemplate(kind, admin, `${appUrl()}/beheer/bewaking`, values)) || isSent;
  return isSent;
}
export const sendMonitorMail = (part: string, problem: string) => sendMonitor("monitorProblem", { onderdeel: part, probleem: problem });
export const sendMonitorSolvedMail = (part: string, text: string) => sendMonitor("monitorSolved", { onderdeel: part, toestand: text });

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
