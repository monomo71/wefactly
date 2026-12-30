import "server-only";

import { and, count, eq, gt } from "drizzle-orm";

import { db } from "@/db";
import { mailMessage } from "@/db/schema";
import { appUrl, getMailAccount } from "@/lib/mail/account";
import { MailError } from "@/lib/mail/mail-error";
import { type OutgoingMail, sendMail } from "@/lib/mail/send";

/** Mails die weFactly zelf verstuurt. */

const MAX_INVITATIONS_PER_DAY = 25;
const firstName = (name: string) => name.trim().split(/\s+/)[0];

/** Voor mails op de achtergrond: een fout komt in het logboek, want er is niemand om hem aan te tonen. */
async function sendInBackground(mail: OutgoingMail) {
  if (!(await getMailAccount(null))) return;
  try {
    await sendMail(null, mail);
  } catch (error) {
    if (!(error instanceof MailError)) throw error;
    console.error(`Mail "${mail.subject}" is niet verstuurd: ${error.message}`);
  }
}

export function sendPasswordMail(user: { name: string; email: string }, url: string) {
  return sendInBackground({
    to: [user.email],
    subject: "Nieuw wachtwoord voor weFactly",
    text: `Hallo ${firstName(user.name)},\n\nJe hebt een nieuw wachtwoord aangevraagd. Met de knop hieronder stel je het in. De link werkt één uur.\n\nHeb je dit niet zelf gevraagd? Dan hoef je niets te doen.`,
    link: { label: "Nieuw wachtwoord instellen", url },
  });
}

export function sendPasswordChangedMail(user: { name: string; email: string }) {
  return sendInBackground({
    to: [user.email],
    subject: "Je wachtwoord voor weFactly is gewijzigd",
    text: `Hallo ${firstName(user.name)},\n\nHet wachtwoord van je account is zojuist gewijzigd.\n\nHeb je dit niet zelf gedaan? Stel dan meteen een nieuw wachtwoord in via "Wachtwoord vergeten" op de inlogpagina.`,
  });
}

export function sendVerificationMail(user: { name: string; email: string }, url: string) {
  return sendInBackground({
    to: [user.email],
    subject: "Bevestig je e-mailadres voor weFactly",
    text: `Hallo ${firstName(user.name)},\n\nBevestig met de knop hieronder dat dit e-mailadres van jou is. De link werkt 24 uur.\n\nHeb je geen account gemaakt? Dan hoef je niets te doen.`,
    link: { label: "E-mailadres bevestigen", url },
  });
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

  const subject = `Uitnodiging voor ${organization.name} in weFactly`;
  await sendMail(null, {
    to: [invitation.email],
    subject,
    text: `Hallo,\n\n${inviter.name} nodigt je uit om samen te werken in weFactly, voor ${organization.name}.\n\nKen je deze afzender niet? Dan hoef je niets te doen.`,
    link: { label: "Uitnodiging bekijken", url: `${appUrl()}/uitnodiging/${invitation.id}` },
  });
  await db.insert(mailMessage).values({ organizationId: organization.id, kind: "invitation", recipients: invitation.email, subject, sentBy: inviter.id });
}
