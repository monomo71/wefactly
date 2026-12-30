const DEFAULT_SECONDS = 600;
const BACKUP_SECONDS = 60;
const MAILING_SECONDS = 15;

/** Herhaalt werk, zonder dat twee rondes door elkaar lopen. */
function repeat(seconds: number, label: string, work: () => Promise<void>) {
  let isBusy = false;
  return setInterval(async () => {
    if (isBusy) return;
    isBusy = true;
    try {
      await work();
    } catch (error) {
      console.error(`${label} mislukt`, error);
    } finally {
      isBusy = false;
    }
  }, seconds * 1000);
}

/** Wordt één keer uitgevoerd als de server start. Hier begint het werk dat zonder gebruiker doorgaat. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const state = globalThis as unknown as { automation?: NodeJS.Timeout };
  if (state.automation) return;
  if (process.env.MIGRATE_ON_START === "true") {
    const { updateDatabase } = await import("@/lib/backups/postgres");
    try {
      await updateDatabase();
    } catch (error) {
      // Niet verder met een database die niet bij deze versie past.
      console.error("Database bijwerken mislukt", error);
      process.exit(1);
    }
  }
  const [{ runAutomation }, { runBackupSchedule }, { runMailings }] = await Promise.all([import("@/lib/automation"), import("@/lib/backups/service"), import("@/lib/newsletter-mailings")]);
  state.automation = repeat(Number(process.env.AUTOMATION_INTERVAL_SECONDS) || DEFAULT_SECONDS, "Automatische taken", runAutomation);
  // Apart, zodat een grote back-up de herinneringen niet ophoudt.
  repeat(Number(process.env.BACKUP_INTERVAL_SECONDS) || BACKUP_SECONDS, "Controle van de back-ups", runBackupSchedule);
  repeat(Number(process.env.MAILING_INTERVAL_SECONDS) || MAILING_SECONDS, "Nieuwsbrieven versturen", runMailings);
}
