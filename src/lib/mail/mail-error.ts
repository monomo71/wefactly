/**
 * Waar het aan lag, voor wie automatisch verstuurt:
 * - `recipient`: dit adres wordt geweigerd, andere kunnen wel.
 * - `account`: de instellingen kloppen niet, dus opnieuw proberen heeft geen zin.
 * - `busy`: zeker niet verstuurd, later proberen kan.
 * - `unknown`: misschien toch aangekomen.
 */
export type MailProblem = "recipient" | "account" | "busy" | "unknown";

/** Een verwachte fout bij het mailen. De tekst is bedoeld voor de gebruiker. */
export class MailError extends Error {
  constructor(
    message: string,
    readonly problem: MailProblem = "unknown",
  ) {
    super(message);
  }
}
