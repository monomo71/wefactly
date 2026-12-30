import { z } from "zod";

/** Waar iemand ja op zegt. Deze tekst wordt bij elke aanmelding bewaard als bewijs. */
export const CONSENT_TEXT = "Ik wil de nieuwsbrief van weFactly, met nieuws, tips en aanbiedingen. Afmelden kan altijd.";

export const subscriberEmail = z.string().trim().toLowerCase().max(254, "Dit e-mailadres is te lang.").pipe(z.email("Vul een geldig e-mailadres in."));

/** Staat in de afmeldlink van een proefmail, die bij niemand hoort. */
export const TEST_TOKEN = "proefmail";

/** Aan wie een nieuwsbrief gaat. Altijd alleen mensen die zich hebben aangemeld. */
export const audienceLabels = { all: "Iedereen die zich heeft aangemeld", customers: "Alleen klanten", others: "Alleen wie nog geen klant is" };
export type Audience = keyof typeof audienceLabels;
