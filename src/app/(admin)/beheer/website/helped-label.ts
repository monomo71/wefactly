/** Hoe vaak een artikel of antwoord hielp, bijvoorbeeld "8 van 10". Een streepje betekent dat nog niemand antwoord gaf. */
export const helpedLabel = ({ helpedCount, notHelpedCount }: { helpedCount: number; notHelpedCount: number }) => (helpedCount + notHelpedCount > 0 ? `${helpedCount} van ${helpedCount + notHelpedCount}` : "-");
