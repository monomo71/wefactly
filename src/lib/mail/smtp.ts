import "server-only";

import { lookup } from "node:dns/promises";
import { BlockList, isIP } from "node:net";
import nodemailer from "nodemailer";

import { type MailAccount, ownerOf, secretContext } from "@/lib/mail/account";
import { MailError, type MailProblem } from "@/lib/mail/mail-error";
import { decrypt } from "@/lib/secrets";

const MAIL_PORTS = [25, 465, 587, 2525];

// Een IPv4-adres in IPv6-vorm (::ffff:127.0.0.1) toetst BlockList zelf aan de IPv4-regels.
const internal = new BlockList();
for (const [network, prefix] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12],
  ["192.0.0.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["224.0.0.0", 4], ["240.0.0.0", 4],
] as const) internal.addSubnet(network, prefix, "ipv4");
for (const [network, prefix] of [
  ["::", 96], ["64:ff9b::", 96], ["64:ff9b:1::", 48], ["2001::", 32], ["2002::", 16], ["fc00::", 7], ["fe80::", 10], ["fec0::", 10], ["ff00::", 8],
] as const) internal.addSubnet(network, prefix, "ipv6");

type SmtpSettings = Pick<MailAccount, "organizationId" | "host" | "port" | "security" | "username">;

/**
 * Zoekt het adres van de server op en controleert het. Klanten vullen zelf een server in; zonder deze controle
 * konden ze weFactly verbinding laten maken met programma's in het eigen netwerk van de server.
 */
async function resolveServer({ organizationId, host, port, security }: SmtpSettings) {
  const internalAllowed = organizationId === null || process.env.MAIL_ALLOW_INTERNAL_HOSTS === "true";
  const addresses = await lookup(host, { all: true }).catch(() => []);
  if (addresses.length === 0) throw new MailError(`De server ${host} is niet gevonden. Controleer de naam.`, "busy");
  const isInternal = addresses.some(({ address, family }) => internal.check(address, family === 6 ? "ipv6" : "ipv4"));

  if (!internalAllowed && isInternal) throw new MailError("Deze server staat in een intern netwerk en is hier niet toegestaan.");
  if (!internalAllowed && !MAIL_PORTS.includes(port)) throw new MailError(`Kies een poort voor mail: ${MAIL_PORTS.join(", ")}.`);
  if (security === "none" && !isInternal) throw new MailError("Zonder beveiliging versturen kan alleen naar een server in je eigen netwerk.");
  return (addresses.find(({ family }) => family === 4) ?? addresses[0]).address;
}

export async function createSmtpTransport(account: SmtpSettings, password: string) {
  const address = await resolveServer(account);
  return nodemailer.createTransport({
    // Verbind met het gecontroleerde adres, zodat het tussendoor niet kan veranderen.
    host: address,
    port: account.port,
    secure: account.security === "tls",
    requireTLS: account.security === "starttls",
    ignoreTLS: account.security === "none",
    tls: { minVersion: "TLSv1.2", servername: isIP(account.host) ? undefined : account.host },
    auth: account.username ? { user: account.username, pass: password } : undefined,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
    disableFileAccess: true,
    disableUrlAccess: true,
  });
}

export function readPassword(account: Pick<MailAccount, "organizationId" | "purpose" | "secret">) {
  if (!account.secret) return "";
  const password = decrypt(account.secret, secretContext(ownerOf(account)));
  if (password === null) throw new MailError("Het opgeslagen wachtwoord is niet meer te lezen. Vul het opnieuw in bij de instellingen voor e-mail.", "account");
  return password;
}

function getProblem(code: string, responseCode: number | undefined, command: string): MailProblem {
  if (code === "EAUTH" || code === "ETLS") return "account";
  if (responseCode && responseCode >= 400 && responseCode < 500) return "busy";
  // Bij DATA is het vaak het spamfilter van de ontvanger.
  if (command === "RCPT TO" || (command === "DATA" && responseCode)) return "recipient";
  if (code === "ECONNECTION" || code === "EDNS" || command === "CONN") return "busy";
  return responseCode ? "account" : "unknown";
}

/** Vertaalt een fout van de mailserver naar een melding waar je iets mee kunt. */
export function toMailError(error: unknown, account: Pick<MailAccount, "provider" | "host">): MailError {
  if (error instanceof MailError) return error;
  const { code = "", responseCode, command = "", message = "" } = error as { code?: string; responseCode?: number; command?: string; message?: string };
  const problem = getProblem(code, responseCode, command);
  console.error("Mail versturen mislukt:", code, responseCode ?? "");

  if (code === "EAUTH") {
    if (account.provider === "google") return new MailError("Google weigert de aanmelding. Gebruik een app-wachtwoord van 16 letters, niet je gewone wachtwoord.", problem);
    if (/(office365|outlook)\.com$/i.test(account.host)) return new MailError("Microsoft weigert de aanmelding. Kies bij Soort mail voor Microsoft 365 en maak verbinding met de knop.", problem);
    return new MailError("De mailserver weigert de aanmelding. Controleer gebruikersnaam en wachtwoord.", problem);
  }
  if (/certificate|self-signed|altname/i.test(message)) return new MailError("Het beveiligingscertificaat van de mailserver klopt niet. Controleer de servernaam bij je provider.", problem);
  if (code === "ETLS" || /wrong version number|ssl|tls/i.test(message)) return new MailError("De beveiligde verbinding lukt niet. Probeer poort 465 met SSL/TLS of poort 587 met STARTTLS.", problem);
  if (code === "EENVELOPE" || code === "EMESSAGE" || responseCode) {
    return new MailError(`De mailserver weigert het bericht${responseCode ? ` (code ${responseCode})` : ""}. Controleer de afzender en de ontvanger.`, problem);
  }
  return new MailError("De mailserver reageert niet. Controleer servernaam, poort en beveiliging.", problem);
}
