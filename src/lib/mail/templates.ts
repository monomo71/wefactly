import { z } from "zod";

/** Teksten van alle mails, met invulwoorden zoals [naam]. Een eigen tekst staat in de database, anders geldt de tekst hier. */

export const placeholders = {
  naam: { description: "Contactpersoon, of anders de naam van de klant", sample: "Anna de Vries" },
  klant: { description: "Bedrijfsnaam van de klant", sample: "Bakkerij De Vries" },
  bedrijf: { description: "Naam van je eigen bedrijf", sample: "Je bedrijf" },
  nummer: { description: "Nummer van de offerte of factuur", sample: "2026-0042" },
  bedrag: { description: "Totaal inclusief btw", sample: "€ 242,00" },
  datum: { description: "Datum van de offerte of factuur", sample: "1 maart 2026" },
  referentie: { description: "Referentie van de klant, als die is ingevuld", sample: "PO-1234" },
  "geldig tot": { description: "Laatste dag dat de offerte geldig is", sample: "31 maart 2026" },
  vervaldatum: { description: "Uiterste betaaldatum", sample: "15 maart 2026" },
  iban: { description: "Je rekeningnummer", sample: "NL91 ABNA 0417 1643 00" },
  rekeninghouder: { description: "Naam bij je rekeningnummer", sample: "Je bedrijf" },
  betaalverzoek: {
    description: "Hele zin met bedrag, datum en rekening. Valt weg als er niets te betalen is",
    sample: "Wilt u het bedrag uiterlijk 15 maart 2026 overmaken naar NL91 ABNA 0417 1643 00 ten name van Je bedrijf, onder vermelding van 2026-0042?",
  },
  betaaldatum: { description: "Dag waarop de betaling binnenkwam", sample: "10 maart 2026" },
  gebruiker: { description: "Voornaam van de gebruiker", sample: "Anna" },
  uitnodiger: { description: "Wie de uitnodiging stuurt", sample: "Bram Jansen" },
  organisatie: { description: "Bedrijf waarvoor de uitnodiging is", sample: "Bakkerij De Vries" },
} as const;
export type Placeholder = keyof typeof placeholders;
export type PlaceholderValues = Partial<Record<Placeholder, string>>;

type TemplateDefinition = {
  /** Van een bedrijf, of van weFactly zelf. */
  scope: "organization" | "platform";
  title: string;
  description: string;
  subject: string;
  body: string;
  fields: readonly Placeholder[];
  /** Tekst van de knop onder de mail. */
  button?: string;
};

const customerFields = ["naam", "klant", "bedrijf", "nummer", "bedrag", "datum", "referentie"] as const;
const greeting = "Beste [naam],";
const closing = "Met vriendelijke groet,\n\n[bedrijf]";
const letter = (...parts: string[]) => parts.join("\n\n");

export const mailTemplates = {
  quote: {
    scope: "organization",
    title: "Offerte",
    description: "Als je een offerte verstuurt",
    subject: "Offerte [nummer] van [bedrijf]",
    body: letter(
      greeting,
      "In de bijlage vindt u offerte [nummer] van [bedrag] inclusief btw. De offerte is geldig tot en met [geldig tot].",
      "Wilt u akkoord geven of heeft u vragen? Beantwoord dan deze e-mail.",
      closing,
    ),
    fields: [...customerFields, "geldig tot"],
  },
  invoice: {
    scope: "organization",
    title: "Factuur",
    description: "Als je een factuur verstuurt",
    subject: "Factuur [nummer] van [bedrijf]",
    body: letter(greeting, "In de bijlage vindt u factuur [nummer] van [bedrag] inclusief btw.", "[betaalverzoek]", "Heeft u vragen? Beantwoord dan deze e-mail.", closing),
    fields: [...customerFields, "vervaldatum", "iban", "rekeninghouder", "betaalverzoek"],
  },
  credit: {
    scope: "organization",
    title: "Creditfactuur",
    description: "Als je een creditfactuur verstuurt",
    subject: "Creditfactuur [nummer] van [bedrijf]",
    body: letter(greeting, "In de bijlage vindt u creditfactuur [nummer] van [bedrag] inclusief btw.", "Heeft u vragen? Beantwoord dan deze e-mail.", closing),
    fields: customerFields,
  },
  paid: {
    scope: "organization",
    title: "Betaling ontvangen",
    description: "Als je een betaalde factuur mailt",
    subject: "Betaling ontvangen voor factuur [nummer]",
    body: letter(
      greeting,
      "Hartelijk dank voor uw betaling. We hebben [bedrag] ontvangen op [betaaldatum]. Factuur [nummer] is daarmee voldaan.",
      "In de bijlage vindt u de factuur voor uw administratie.",
      closing,
    ),
    fields: [...customerFields, "betaaldatum"],
  },
  verification: {
    scope: "platform",
    title: "E-mailadres bevestigen",
    description: "Na het registreren",
    subject: "Bevestig je e-mailadres voor weFactly",
    body: letter("Hallo [gebruiker],", "Bevestig met de knop hieronder dat dit e-mailadres van jou is. De link werkt 24 uur.", "Heb je geen account gemaakt? Dan hoef je niets te doen."),
    fields: ["gebruiker"],
    button: "E-mailadres bevestigen",
  },
  password: {
    scope: "platform",
    title: "Nieuw wachtwoord",
    description: "Bij wachtwoord vergeten",
    subject: "Nieuw wachtwoord voor weFactly",
    body: letter(
      "Hallo [gebruiker],",
      "Je hebt een nieuw wachtwoord aangevraagd. Met de knop hieronder stel je het in. De link werkt één uur.",
      "Heb je dit niet zelf gevraagd? Dan hoef je niets te doen.",
    ),
    fields: ["gebruiker"],
    button: "Nieuw wachtwoord instellen",
  },
  passwordChanged: {
    scope: "platform",
    title: "Wachtwoord gewijzigd",
    description: "Melding nadat iemand het eigen wachtwoord wijzigt",
    subject: "Je wachtwoord voor weFactly is gewijzigd",
    body: letter(
      "Hallo [gebruiker],",
      "Het wachtwoord van je account is zojuist gewijzigd.",
      'Heb je dit niet zelf gedaan? Stel dan meteen een nieuw wachtwoord in via "Wachtwoord vergeten" op de inlogpagina.',
    ),
    fields: ["gebruiker"],
  },
  invitation: {
    scope: "platform",
    title: "Uitnodiging",
    description: "Als een bedrijf een collega uitnodigt",
    subject: "Uitnodiging voor [organisatie] in weFactly",
    body: letter("Hallo,", "[uitnodiger] nodigt je uit om samen te werken in weFactly, voor [organisatie].", "Ken je deze afzender niet? Dan hoef je niets te doen."),
    fields: ["uitnodiger", "organisatie"],
    button: "Uitnodiging bekijken",
  },
} as const satisfies Record<string, TemplateDefinition>;

export type TemplateKind = keyof typeof mailTemplates;
export type TemplateScope = TemplateDefinition["scope"];
export const templateKinds = Object.keys(mailTemplates) as TemplateKind[];
export const getDefinition = (kind: TemplateKind): TemplateDefinition => mailTemplates[kind];

const pattern = /\[([^[\]\n]{1,40})\]/g;
const nameOf = (word: string) => word.trim().toLowerCase();

/** Vult de invulwoorden in. Een alinea die daardoor leeg raakt, valt weg. */
export function fillTemplate(text: string, values: PlaceholderValues) {
  // In één keer, zodat een invulwoord in een klantnaam gewone tekst blijft.
  const fill = (part: string) => part.replace(pattern, (match, word: string) => values[nameOf(word) as Placeholder] ?? match);
  return text
    .trim()
    .split(/\n{2,}/)
    .map(fill)
    .filter((part) => part.trim())
    .join("\n\n");
}

export const fillSubject = (text: string, values: PlaceholderValues) => fillTemplate(text, values).replace(/\s+/g, " ");

export function sampleValues(kind: TemplateKind, companyName: string): PlaceholderValues {
  return Object.fromEntries(getDefinition(kind).fields.map((field) => [field, placeholders[field].sample.replaceAll("Je bedrijf", () => companyName)]));
}

export function templateSchema(kind: TemplateKind) {
  const { fields } = getDefinition(kind);
  const checkWords = (text: string, context: z.RefinementCtx) => {
    const unknown = [...text.matchAll(pattern)].find(([, word]) => !fields.includes(nameOf(word) as Placeholder));
    if (unknown) context.addIssue({ code: "custom", message: `${unknown[0]} is hier geen invulwoord. Kies er een uit de lijst.` });
  };
  return z.object({
    subject: z.string().trim().min(1, "Vul een onderwerp in.").max(200, "Gebruik maximaal 200 tekens.").regex(/^[^\r\n]*$/, "Gebruik één regel.").superRefine(checkWords),
    body: z.string().transform((value) => value.replace(/\r\n/g, "\n").trim()).pipe(z.string().min(1, "Vul een tekst in.").max(5000, "Gebruik maximaal 5000 tekens.").superRefine(checkWords)),
  });
}

export type MailStyle = { accentColor: string; backgroundColor: string; showLogo: boolean };
export const defaultMailStyle: MailStyle = { accentColor: "#111111", backgroundColor: "#f3f1f1", showLogo: true };
export type MailTemplateView = { kind: TemplateKind; subject: string; body: string; isCustom: boolean };
