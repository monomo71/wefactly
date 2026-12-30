/** Toegang van een bedrijf. De beheerder van weFactly kan een bedrijf pauzeren of blokkeren. */

export const accessLabels = { open: "Open", paused: "Gepauzeerd", blocked: "Geblokkeerd" } as const;
export type Access = keyof typeof accessLabels;
/** "closing" is een bedrijf dat wordt verwijderd. Dat gaat via lib/deletions.ts, niet via het paneel voor toegang. */
export const restrictionLabels = { paused: accessLabels.paused, blocked: accessLabels.blocked, closing: "Wordt verwijderd" } as const;
export type Restriction = { kind: keyof typeof restrictionLabels; reason: string };

/** Een beheerder van weFactly die bij het bedrijf is ingelogd om alleen te kijken. Staat niet in de database als beperking. */
export type Viewing = { kind: "viewing"; reason: string };

const paused = { ok: false as const, message: "Je bedrijf is gepauzeerd. Je kunt alles bekijken, maar niets wijzigen of versturen." };
const viewing = { ok: false as const, message: "Je kijkt alleen mee. Log opnieuw in bij dit bedrijf en kies dat je ook iets wilt wijzigen." };

/** Antwoord van elke actie die iets wijzigt of verstuurt terwijl dat nu niet mag. */
export const refused = ({ kind }: Restriction | Viewing) => (kind === "viewing" ? viewing : paused);
