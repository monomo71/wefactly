const DEFAULT_SECONDS = 600;

/** Wordt één keer uitgevoerd als de server start. Hier begint het werk dat zonder gebruiker doorgaat. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const state = globalThis as unknown as { automation?: NodeJS.Timeout };
  if (state.automation) return;
  const { runAutomation } = await import("@/lib/automation");
  const seconds = Number(process.env.AUTOMATION_INTERVAL_SECONDS) || DEFAULT_SECONDS;

  let isBusy = false;
  state.automation = setInterval(async () => {
    if (isBusy) return;
    isBusy = true;
    try {
      await runAutomation();
    } catch (error) {
      console.error("Automatische taken mislukt", error);
    } finally {
      isBusy = false;
    }
  }, seconds * 1000);
}
