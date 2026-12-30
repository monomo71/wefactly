/** Fout met een melding die de beheerder kan lezen. */
export class BackupError extends Error {}

/** Onverwachte fouten komen volledig in het logboek van de server. */
export function toBackupMessage(error: unknown) {
  if (error instanceof BackupError) return error.message;
  console.error("Back-up mislukt", error);
  const code = (error as { code?: string } | null)?.code;
  if (code === "ENOSPC") return "De schijf van de server is vol. Maak ruimte vrij en probeer het opnieuw.";
  if (code === "EACCES" || code === "EPERM" || code === "EROFS") return "weFactly mag niet schrijven in de map voor back-ups. Controleer de rechten van BACKUP_DIR.";
  return "Er ging iets onverwachts mis. De oorzaak staat in het logboek van de server.";
}
