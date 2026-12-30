/** Haalt spaties weg en maakt letters klein, want zo staan de codes in de database. */
export const cleanCode = (value: unknown) => String(value ?? "").replace(/\s/g, "").toLowerCase();

const messages: Record<string, string> = {
  INVALID_CODE: "Deze code klopt niet. Wacht tot je app een nieuwe code toont en probeer het opnieuw.",
  INVALID_BACKUP_CODE: "Deze herstelcode klopt niet of is al gebruikt.",
  INVALID_PASSWORD: "Dit wachtwoord klopt niet.",
  ACCOUNT_TEMPORARILY_LOCKED: "Er is te vaak een verkeerde code ingevuld. Probeer het over een kwartier opnieuw.",
};

/** Vertaalt een fout bij inloggen in twee stappen. */
export function twoFactorMessage({ code, status }: { code?: string; status: number }) {
  if (code && messages[code]) return messages[code];
  return status === 429 ? "Dat ging te snel. Wacht even en probeer het opnieuw." : "Dat lukt nu niet. Probeer het later opnieuw.";
}
