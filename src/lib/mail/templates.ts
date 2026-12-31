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
  ontvangen: { description: "Bedrag van de laatste betaling", sample: "€ 121,00" },
  openstaand: { description: "Bedrag dat nu nog betaald moet worden", sample: "€ 121,00" },
  "te betalen": { description: "Openstaand bedrag met eventuele kosten", sample: "€ 161,00" },
  "dagen te laat": { description: "Aantal dagen na de uiterste betaaldatum", sample: "10" },
  kostenregel: {
    description: "Hele zin over bijkomende kosten. Valt weg als er geen kosten zijn, dus altijd bij particulieren",
    sample: "Voor deze aanmaning brengen we € 40,00 in rekening. Het totaal komt daarmee op € 161,00.",
  },
  gevolgen: {
    description: "Wat er gebeurt als de klant niet betaalt, met de wettelijke incassokosten. Laat dit staan: zonder deze zin mag je een particulier later geen incassokosten rekenen",
    sample: "Betaalt u niet binnen 14 dagen, gerekend vanaf de dag na ontvangst van deze e-mail, dan brengen we € 40,00 aan wettelijke incassokosten in rekening.",
  },
  gebeurtenis: { description: "Wat er is veranderd, als hele zin", sample: "Er zijn nieuwe herstelcodes gemaakt. De oude werken niet meer." },
  gebruiker: { description: "Voornaam van de gebruiker", sample: "Anna" },
  uitnodiger: { description: "Wie de uitnodiging stuurt", sample: "Bram Jansen" },
  organisatie: { description: "Naam van het bedrijf", sample: "Bakkerij De Vries" },
  reden: { description: "De reden die je zelf hebt ingevuld", sample: "De laatste betaling is niet gelukt. Betaal die om verder te gaan." },
  probleem: { description: "Wat er misging", sample: "De schijf van de server is vol." },
  periode: { description: "Welke jaren er zijn gedownload", sample: "het jaar 2026" },
  einddatum: { description: "Vanaf deze dag wordt het bedrijf verwijderd", sample: "31 maart 2026" },
  dagen: { description: "Hoeveel dagen er nog over zijn", sample: "7 dagen" },
  pakket: { description: "Naam van het pakket", sample: "Basis, per jaar" },
  gevolg: { description: "Wat er nu met het pakket gebeurt, als hele zin", sample: "Voorbeeld BV houdt het pakket nog tot en met 1 maart 2027. Betaal voor die tijd, dan merk je er niets van." },
  ticket: { description: "Nummer van het bericht", sample: "42" },
  soort: { description: "Vraag, probleem of idee", sample: "vraag" },
  onderwerp: { description: "Onderwerp van het bericht", sample: "Hoe pas ik mijn logo aan?" },
  bericht: { description: "De tekst van het bericht", sample: "Ik kan nergens vinden waar ik mijn logo kan aanpassen. Kun je me helpen?" },
  "laatst actief": { description: "Laatste dag dat iemand van het bedrijf inlogde", sample: "1 maart 2026" },
  "reageren tot": { description: "Laatste dag om te reageren", sample: "31 maart 2027" },
  bedrijven: { description: "Lijst van bedrijven die niet hebben gereageerd", sample: "Bakkerij De Vries, laatst actief op 1 maart 2026" },
  verlengdatum: { description: "Dag waarop er wordt afgeschreven", sample: "1 maart 2027" },
  "back-upregel": { description: "Hele zin over hoe lang de gegevens nog in back-ups staan", sample: "We halen je gegevens ook uit onze back-ups. Dat is meestal binnen een dag klaar." },
  toestand: { description: "Hoe het er nu voor staat", sample: "De schijf van de server is 40% vol. Er is nog 150 GB vrij." },
  onderdeel: { description: "Het onderdeel van de server", sample: "Schijfruimte" },
  "laatste back-up": { description: "Moment van de laatste goede back-up", sample: "1 maart 2026 om 03:00" },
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
const reminderFields = [...customerFields, "vervaldatum", "openstaand", "te betalen", "dagen te laat", "iban", "rekeninghouder", "betaalverzoek", "kostenregel"] as const;
const paidAlready = "Heeft u intussen betaald? Dan kunt u deze e-mail als niet verzonden beschouwen. Klopt er iets niet aan de factuur? Beantwoord dan deze e-mail.";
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
      "Hartelijk dank voor uw betaling. Factuur [nummer] van [bedrag] is daarmee op [betaaldatum] volledig voldaan.",
      "In de bijlage vindt u de factuur voor uw administratie.",
      closing,
    ),
    fields: [...customerFields, "betaaldatum"],
  },
  partlyPaid: {
    scope: "organization",
    title: "Deelbetaling ontvangen",
    description: "Als je een klant bedankt voor een aanbetaling of deelbetaling",
    subject: "Betaling ontvangen voor factuur [nummer]",
    body: letter(greeting, "Hartelijk dank voor uw betaling van [ontvangen] op [betaaldatum] voor factuur [nummer].", "Van deze factuur staat nog [openstaand] open. In de bijlage vindt u de bijgewerkte factuur.", "[betaalverzoek]", closing),
    fields: [...customerFields, "ontvangen", "betaaldatum", "openstaand", "vervaldatum", "iban", "rekeninghouder", "betaalverzoek"],
  },
  reminder1: {
    scope: "organization",
    title: "1e herinnering",
    description: "Kort na de uiterste betaaldatum",
    subject: "Herinnering: factuur [nummer]",
    body: letter(
      greeting,
      "Misschien is het u ontgaan: van factuur [nummer] van [datum] staat nog [openstaand] open. De uiterste betaaldatum was [vervaldatum].",
      "[kostenregel]",
      "[betaalverzoek]",
      paidAlready,
      closing,
    ),
    fields: reminderFields,
  },
  reminder2: {
    scope: "organization",
    title: "2e herinnering",
    description: "Als de eerste herinnering niet hielp",
    subject: "Tweede herinnering: factuur [nummer]",
    body: letter(
      greeting,
      "We hebben nog geen betaling ontvangen voor factuur [nummer] van [datum]. Er staat [openstaand] open. De uiterste betaaldatum was [vervaldatum].",
      "[kostenregel]",
      "[betaalverzoek]",
      paidAlready,
      closing,
    ),
    fields: reminderFields,
  },
  notice1: {
    scope: "organization",
    title: "1e aanmaning",
    description: "Als twee herinneringen niet hielpen",
    subject: "Aanmaning: factuur [nummer]",
    body: letter(
      greeting,
      "Ondanks onze herinneringen staat van factuur [nummer] van [datum] nog [openstaand] open. De betaling is nu [dagen te laat] dagen te laat.",
      "[kostenregel]",
      "[betaalverzoek]",
      "Lukt betalen op dit moment niet? Neem dan contact met ons op, dan zoeken we samen een oplossing.",
      paidAlready,
      closing,
    ),
    fields: reminderFields,
  },
  notice2: {
    scope: "organization",
    title: "Laatste aanmaning",
    description: "De laatste stap voor incasso, met 14 dagen om te betalen",
    subject: "Laatste aanmaning: factuur [nummer]",
    body: letter(
      greeting,
      "Van factuur [nummer] van [datum] staat nog steeds [openstaand] open. De betaling is nu [dagen te laat] dagen te laat. Dit is onze laatste aanmaning.",
      "[kostenregel]",
      "[betaalverzoek]",
      "[gevolgen]",
      paidAlready,
      closing,
    ),
    fields: [...reminderFields, "gevolgen"],
  },
  collection: {
    scope: "organization",
    title: "Ter incasso",
    description: "Als je de factuur uit handen geeft. Gaat nooit automatisch",
    subject: "Factuur [nummer] gaat naar incasso",
    body: letter(
      greeting,
      "Ondanks onze aanmaningen hebben we voor factuur [nummer] van [datum] geen volledige betaling ontvangen. Er staat [openstaand] open. We geven de factuur daarom uit handen aan een incassobureau.",
      "[kostenregel]",
      "Dit is nog te voorkomen. [betaalverzoek]",
      closing,
    ),
    fields: reminderFields,
  },
  quoteReminder: {
    scope: "organization",
    title: "Offerte verloopt bijna",
    description: "Herinnering voor een offerte waarop nog geen antwoord is",
    subject: "Offerte [nummer] is geldig tot en met [geldig tot]",
    body: letter(
      greeting,
      "Op [datum] stuurden we u offerte [nummer] van [bedrag] inclusief btw. De offerte is geldig tot en met [geldig tot].",
      "Wilt u akkoord geven of heeft u nog vragen? Beantwoord dan deze e-mail. In de bijlage vindt u de offerte nog een keer.",
      closing,
    ),
    fields: [...customerFields, "geldig tot"],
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
  twoFactorChanged: {
    scope: "platform",
    title: "Inloggen in twee stappen gewijzigd",
    description: "Melding als iemand de tweede stap opnieuw instelt of een herstelcode gebruikt",
    subject: "Je beveiliging van weFactly is gewijzigd",
    body: letter(
      "Hallo [gebruiker],",
      "[gebeurtenis]",
      "Was jij dit niet? Stel dan meteen een nieuw wachtwoord in via \"Wachtwoord vergeten\" op de inlogpagina en laat het ons weten.",
    ),
    fields: ["gebruiker", "gebeurtenis"],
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
  newsletterConfirm: {
    scope: "platform",
    title: "Nieuwsbrief bevestigen",
    description: "Als iemand zich op de website aanmeldt voor de nieuwsbrief",
    subject: "Bevestig je aanmelding voor de nieuwsbrief",
    body: letter("Hallo,", "Je wilt de nieuwsbrief van weFactly ontvangen. Klik op de knop om dat te bevestigen. De link werkt 7 dagen.", "Heb je je niet aangemeld? Dan hoef je niets te doen. Je krijgt dan geen nieuwsbrief."),
    fields: [],
    button: "Aanmelding bevestigen",
  },
  organizationPaused: {
    scope: "platform",
    title: "Bedrijf gepauzeerd",
    description: "Aan de eigenaars als je een bedrijf pauzeert",
    subject: "[organisatie] is gepauzeerd in weFactly",
    body: letter(
      "Hallo [gebruiker],",
      "We hebben [organisatie] in weFactly gepauzeerd. Dit is de reden:",
      "[reden]",
      "Je kunt nog inloggen, alles bekijken en pdf's downloaden. Nieuwe offertes en facturen maken of versturen kan nu niet, en automatische herinneringen staan stil. Je klanten kunnen hun facturen nog wel betalen.",
      "Heb je vragen? Beantwoord dan deze e-mail.",
    ),
    fields: ["gebruiker", "organisatie", "reden"],
    button: "Naar weFactly",
  },
  organizationBlocked: {
    scope: "platform",
    title: "Bedrijf geblokkeerd",
    description: "Aan de eigenaars als je een bedrijf blokkeert",
    subject: "[organisatie] is geblokkeerd in weFactly",
    body: letter(
      "Hallo [gebruiker],",
      "We hebben [organisatie] in weFactly geblokkeerd. Dit is de reden:",
      "[reden]",
      "Niemand van je bedrijf kan nu inloggen in deze administratie. Ook de betaallinks in verstuurde facturen werken niet. Je gegevens zijn niet verwijderd.",
      "Klopt dit niet, of heb je vragen? Beantwoord dan deze e-mail.",
    ),
    fields: ["gebruiker", "organisatie", "reden"],
  },
  organizationReopened: {
    scope: "platform",
    title: "Bedrijf weer open",
    description: "Aan de eigenaars als pauzeren of blokkeren voorbij is",
    subject: "[organisatie] is weer open in weFactly",
    body: letter("Hallo [gebruiker],", "Je kunt [organisatie] weer helemaal gebruiken in weFactly. Al je gegevens zijn er nog.", "Automatische herinneringen gaan weer verder, als je die aan had staan. Kijk dus even of alle betalingen zijn bijgewerkt."),
    fields: ["gebruiker", "organisatie"],
    button: "Naar weFactly",
  },
  organizationExported: {
    scope: "platform",
    title: "Administratie gedownload",
    description: "Aan de eigenaars als jij in Beheer hun administratie downloadt",
    subject: "De administratie van [organisatie] is gedownload",
    body: letter("Hallo [gebruiker],", "De beheerder van weFactly heeft een kopie van de administratie van [organisatie] gedownload. Het gaat om [periode].", "Reden:\n[reden]", "Er is niets gewijzigd of verwijderd. Verwachtte je dit niet? Neem dan contact op met de beheerder."),
    fields: ["gebruiker", "organisatie", "periode", "reden"],
  },
  deletionAnnounced: {
    scope: "platform",
    title: "Bedrijf wordt verwijderd",
    description: "Aan de eigenaars als je het verwijderen aankondigt",
    subject: "[organisatie] wordt verwijderd uit weFactly",
    body: letter(
      "Hallo [gebruiker],",
      "We gaan [organisatie] verwijderen uit weFactly. Dit is de reden:",
      "[reden]",
      "Dat gebeurt op of kort na [einddatum]. Tot die tijd zijn al je gegevens er nog, maar je kunt er niet meer in werken. Je kunt nog wel inloggen om je hele administratie te downloaden, met al je facturen als pdf.",
      "Doe dat op tijd. Je moet je administratie 7 jaar bewaren voor de Belastingdienst, en na het verwijderen kunnen we je gegevens niet meer terughalen.",
      "Automatische herinneringen aan je klanten staan stil. Betalen via de link in een factuur kan nog tot het bedrijf is verwijderd.",
      "Klopt dit niet, of wil je toch verder? Beantwoord dan deze e-mail vóór [einddatum].",
    ),
    fields: ["gebruiker", "organisatie", "reden", "einddatum"],
    button: "Administratie downloaden",
  },
  deletionReminder: {
    scope: "platform",
    title: "Herinnering aan verwijderen",
    description: "Aan de eigenaars, 14 dagen, 7 dagen en 1 dag vooraf",
    subject: "Nog [dagen]: [organisatie] wordt verwijderd uit weFactly",
    body: letter(
      "Hallo [gebruiker],",
      "Over [dagen], op [einddatum], verwijderen we [organisatie] uit weFactly.",
      "Heb je je administratie al gedownload? Log anders in en doe het nu. Na het verwijderen kunnen we je gegevens niet meer terughalen.",
      "Heb je alles al? Dan hoef je niets te doen. Wil je toch verder met weFactly? Beantwoord dan deze e-mail vóór [einddatum].",
    ),
    fields: ["gebruiker", "organisatie", "reden", "einddatum", "dagen"],
    button: "Administratie downloaden",
  },
  deletionCanceled: {
    scope: "platform",
    title: "Verwijderen gaat niet door",
    description: "Aan de eigenaars als je het verwijderen terugdraait",
    subject: "[organisatie] wordt niet verwijderd",
    body: letter("Hallo [gebruiker],", "Goed nieuws: we verwijderen [organisatie] niet. Al je gegevens zijn er nog en je kunt meteen verder in weFactly.", "Automatische herinneringen gaan ook weer verder, als je die aan had staan. Kijk dus even of alle betalingen zijn bijgewerkt."),
    fields: ["gebruiker", "organisatie"],
    button: "Naar weFactly",
  },
  deletionDone: {
    scope: "platform",
    title: "Bedrijf is verwijderd",
    description: "Aan de eigenaars, als laatste bericht",
    subject: "[organisatie] is verwijderd uit weFactly",
    body: letter("Hallo [gebruiker],", "[organisatie] is verwijderd uit weFactly, met alle klanten, producten, offertes en facturen.", "[back-upregel]", "Bewaar het bestand met je administratie goed. Je moet het 7 jaar bewaren voor de Belastingdienst.", "Bedankt dat je weFactly hebt gebruikt."),
    fields: ["gebruiker", "organisatie", "back-upregel"],
  },
  deletionReady: {
    scope: "platform",
    title: "Bedrijf kan worden verwijderd",
    description: "Aan de beheerders van weFactly, als de einddatum is bereikt",
    subject: "[organisatie] kan nu worden verwijderd",
    body: letter("Hallo [gebruiker],", "De einddatum van [organisatie] is bereikt. Er is nog niets verwijderd.", "Open het bedrijf in Beheer om het definitief te verwijderen, of draai het verwijderen terug."),
    fields: ["gebruiker", "organisatie", "reden", "einddatum"],
    button: "Naar Beheer",
  },
  planRenewal: {
    scope: "platform",
    title: "Pakket wordt verlengd",
    description: "Aan de eigenaars, een week voor de automatische afschrijving",
    subject: "Het pakket van [organisatie] wordt op [verlengdatum] verlengd",
    body: letter(
      "Hallo [gebruiker],",
      "Op [verlengdatum] verlengen we het pakket van [organisatie]: [pakket]. We schrijven dan [bedrag] inclusief btw af van de rekening waarmee je eerder hebt betaald.",
      "Je hoeft niets te doen. Na de betaling krijg je een factuur.",
      "Wil je iets wijzigen of opzeggen? Doe dat vóór [verlengdatum] bij Instellingen > Pakket.",
    ),
    fields: ["gebruiker", "organisatie", "pakket", "bedrag", "verlengdatum"],
    button: "Pakket bekijken",
  },
  planFailed: {
    scope: "platform",
    title: "Betaling van pakket mislukt",
    description: "Aan de eigenaars, als de automatische afschrijving niet lukt of wordt teruggeboekt",
    subject: "De betaling voor het pakket van [organisatie] is niet gelukt",
    body: letter(
      "Hallo [gebruiker],",
      "De automatische betaling van [bedrag] voor het pakket [pakket] van [organisatie] is niet gelukt.",
      "[gevolg]",
      "Al je gegevens blijven bewaard.",
      "Klopt er iets niet? Beantwoord dan deze e-mail.",
    ),
    fields: ["gebruiker", "organisatie", "pakket", "bedrag", "gevolg"],
    button: "Nu betalen",
  },
  planReminder: {
    scope: "platform",
    title: "Herinnering aan betaling van pakket",
    description: "Aan de eigenaars, halverwege de dagen om alsnog te betalen en op de laatste dag",
    subject: "Het pakket van [organisatie] stopt na [einddatum]",
    body: letter(
      "Hallo [gebruiker],",
      "De betaling van [bedrag] voor het pakket [pakket] van [organisatie] is nog niet binnen.",
      "[einddatum] is de laatste dag dat je het pakket hebt. Betaal voor het einde van die dag, dan loopt alles gewoon door. Anders krijgt [organisatie] daarna het gratis pakket.",
      "Al je gegevens blijven bewaard. Betaal je later, dan komt alles terug.",
      "Klopt er iets niet? Beantwoord dan deze e-mail.",
    ),
    fields: ["gebruiker", "organisatie", "pakket", "bedrag", "einddatum"],
    button: "Nu betalen",
  },
  ticketReceived: {
    scope: "platform",
    title: "Nieuw bericht in Tickets",
    description: "Aan de beheerders van weFactly, bij elk bericht van een bedrijf",
    subject: "[organisatie]: [onderwerp]",
    body: letter("Hallo [gebruiker],", "Er is een nieuw bericht van [organisatie] bij ticket [ticket], [soort].", "[bericht]", "Antwoorden doe je in Beheer, niet door deze mail te beantwoorden."),
    fields: ["gebruiker", "organisatie", "ticket", "soort", "onderwerp", "bericht"],
    button: "Ticket bekijken",
  },
  ticketReply: {
    scope: "platform",
    title: "Antwoord op een ticket",
    description: "Aan wie het bericht stuurde, als je antwoordt of de vraag afrondt",
    subject: "Bericht over: [onderwerp]",
    body: letter("Hallo [gebruiker],", "Er is nieuws over je bericht [ticket] aan weFactly.", "[bericht]", "Wil je reageren? Doe dat in weFactly bij Hulp, dan blijft alles bij elkaar."),
    fields: ["gebruiker", "organisatie", "ticket", "onderwerp", "bericht"],
    button: "Bekijken en reageren",
  },
  inactive: {
    scope: "platform",
    title: "Bedrijf lang niet gebruikt",
    description: "Aan de eigenaars, als er lang niemand heeft ingelogd",
    subject: "Wil je [organisatie] houden in weFactly?",
    body: letter(
      "Hallo [gebruiker],",
      "Er heeft sinds [laatst actief] niemand van [organisatie] ingelogd in weFactly.",
      "Wil je [organisatie] houden? Log dan uiterlijk [reageren tot] één keer in. Meer hoef je niet te doen.",
      "Horen we niets, dan kunnen we besluiten het bedrijf te verwijderen. Daar krijg je eerst nog bericht van, met een datum en de tijd om je administratie te downloaden. Je moet die 7 jaar bewaren voor de Belastingdienst.",
      "Heb je een vraag? Beantwoord dan deze e-mail.",
    ),
    fields: ["gebruiker", "organisatie", "laatst actief", "reageren tot"],
    button: "Inloggen",
  },
  inactiveList: {
    scope: "platform",
    title: "Bedrijven zonder reactie",
    description: "Aan de beheerders van weFactly, als een ongebruikt bedrijf niet heeft gereageerd",
    subject: "Er zijn bedrijven die weFactly niet meer gebruiken",
    body: letter("Hallo [gebruiker],", "Deze bedrijven kregen een mail omdat ze weFactly lang niet hebben gebruikt. Er heeft niemand ingelogd:", "[bedrijven]", "Kies in Beheer per bedrijf of je het bewaart of het verwijderen aankondigt. Er verdwijnt niets vanzelf."),
    fields: ["gebruiker", "bedrijven"],
    button: "Bedrijven bekijken",
  },
  backupFailed: {
    scope: "platform",
    title: "Back-up mislukt",
    description: "Aan de beheerders van weFactly, hoogstens één keer per dag",
    subject: "De back-up van weFactly is mislukt",
    body: letter("Hallo [gebruiker],", "De automatische back-up van weFactly is niet goed gegaan.", "[probleem]", "Laatste goede back-up: [laatste back-up].", "Kijk er vandaag nog naar, zodat je gegevens veilig blijven."),
    fields: ["gebruiker", "probleem", "laatste back-up"],
    button: "Back-ups bekijken",
  },
  monitorProblem: {
    scope: "platform",
    title: "Server heeft aandacht nodig",
    description: "Aan de beheerders van weFactly, als de schijf vol raakt of back-ups uitblijven",
    subject: "Let op: [onderdeel] van weFactly",
    body: letter("Hallo [gebruiker],", "De bewaking van weFactly ziet iets dat aandacht nodig heeft.", "[probleem]", "Zolang het niet is opgelost, krijg je elke week een herinnering."),
    fields: ["gebruiker", "onderdeel", "probleem"],
    button: "Bewaking bekijken",
  },
  monitorSolved: {
    scope: "platform",
    title: "Server weer in orde",
    description: "Aan de beheerders van weFactly, als een probleem met de server is opgelost",
    subject: "Opgelost: [onderdeel] van weFactly",
    body: letter("Hallo [gebruiker],", "Het probleem met de server is opgelost.", "[toestand]"),
    fields: ["gebruiker", "onderdeel", "toestand"],
    button: "Bewaking bekijken",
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
