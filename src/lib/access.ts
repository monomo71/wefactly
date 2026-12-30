/** Toegang van een bedrijf. De beheerder van weFactly kan een bedrijf pauzeren of blokkeren. */

export const accessLabels = { open: "Open", paused: "Gepauzeerd", blocked: "Geblokkeerd" } as const;
export type Access = keyof typeof accessLabels;
/** "closing" is een bedrijf dat wordt verwijderd. Dat gaat via lib/deletions.ts, niet via het paneel voor toegang. */
export const restrictionLabels = { paused: accessLabels.paused, blocked: accessLabels.blocked, closing: "Wordt verwijderd" } as const;
export type Restriction = { kind: keyof typeof restrictionLabels; reason: string };

/** Antwoord van elke actie die iets wijzigt of verstuurt zolang een bedrijf is gepauzeerd. */
export const paused = { ok: false as const, message: "Je bedrijf is gepauzeerd. Je kunt alles bekijken, maar niets wijzigen of versturen." };
