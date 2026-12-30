import { page } from "./defaults";
import type { SiteCategory } from "./shared";

/** De eerste artikelen, vragen en blogberichten. Ze staan klaar als concept; de beheerder past ze aan en publiceert ze. */

type Steps = [title: string, text: string][];
type StarterArticle = { category: string; slug: string; title: string; summary: string; intro?: string; steps?: Steps; body?: string; tip?: [title: string, text: string] };

export const starterCategories: Omit<SiteCategory, "id">[] = [
  { kind: "article", name: "Beginnen", description: "Van je bedrijfsgegevens tot je eerste factuur." },
  { kind: "article", name: "Offertes en facturen", description: "Maken, aanpassen, corrigeren en nummeren." },
  { kind: "article", name: "Betaald krijgen", description: "Online betalen, herinneren en betalingen bijhouden." },
  { kind: "article", name: "Instellingen en team", description: "Mail, teksten, collega's en je gegevens." },
  { kind: "question", name: "Beginnen", description: "" },
  { kind: "question", name: "Prijzen en betalen", description: "" },
  { kind: "question", name: "Facturen", description: "" },
  { kind: "question", name: "Je gegevens", description: "" },
  { kind: "question", name: "Zelf installeren", description: "" },
];

const articles: StarterArticle[] = [
  {
    category: "Beginnen",
    slug: "je-eerste-factuur-maken",
    title: "Je eerste factuur maken",
    summary: "Kies een klant, vul de regels in en verstuur de factuur per e-mail.",
    steps: [
      ["Open Facturen en kies Nieuwe factuur", "Staat je klant er nog niet in? Maak die dan eerst aan bij Klanten."],
      ["Kies de klant en de factuurdatum", "De betaaltermijn staat al ingevuld. Je kunt hem per factuur aanpassen."],
      ["Vul de regels in", "Kies een product uit je lijst of typ zelf een omschrijving. weFactly rekent de btw en het totaal uit."],
      ["Kies Concept opslaan", "Een concept kun je nog aanpassen of verwijderen. Het telt niet mee voor je limiet."],
      ["Kies bij de factuur Versturen per e-mail", "De factuur wordt definitief en krijgt een nummer. Daarna zie je de mail en kun je de tekst nog aanpassen."],
    ],
    tip: ["Definitief is definitief", "Een definitieve factuur kun je niet meer wijzigen. Klopt er iets niet, maak dan een creditnota."],
  },
  {
    category: "Beginnen",
    slug: "bedrijfsgegevens-en-logo-instellen",
    title: "Je bedrijfsgegevens en logo instellen",
    summary: "Zorg dat je naam, KVK-nummer, btw-nummer en logo goed op elke offerte en factuur staan.",
    steps: [
      ["Ga naar Instellingen > Bedrijf", "Alleen een eigenaar of beheerder kan deze gegevens wijzigen."],
      ["Vul je gegevens in", "Je bedrijfsnaam, adres, KVK-nummer, btw-nummer en IBAN komen op je facturen te staan."],
      ["Voeg je logo toe", "Een JPG, PNG of WebP van maximaal 10 MB is goed."],
      ["Kies hoe groot het logo wordt", "Bekijk de voorbeeldfactuur om te zien hoe het eruitziet en kies daarna Opslaan."],
    ],
  },
  {
    category: "Beginnen",
    slug: "klanten-en-contactpersonen-toevoegen",
    title: "Klanten en contactpersonen toevoegen",
    summary: "Maak een zakelijke of particuliere klant aan, met één of meer contactpersonen.",
    steps: [
      ["Open Klanten en kies Nieuwe klant", "Kies eerst of de klant zakelijk of particulier is."],
      ["Vul de naam en het adres in", "Bij een particulier vul je de naam van de persoon in."],
      ["Voeg contactpersonen toe", "Elke contactpersoon heeft een eigen e-mailadres, telefoonnummer en notitie. Eén persoon is het hoofdcontact."],
      ["Sla de klant op", "Je kunt meteen een offerte of factuur voor deze klant maken."],
    ],
    body: "<h2>Facturen naar een ander adres</h2><p>Heeft je klant een aparte administratie? Vul dan bij de klant een <strong>E-mailadres voor facturen</strong> in. Laat je dat leeg, dan gaan facturen naar het gewone e-mailadres.</p><h2>Klanten in groepen</h2><p>Maak groepen bij <strong>Instellingen &gt; Klantgroepen</strong>. In het overzicht van klanten kun je daarna op groep filteren.</p>",
  },
  {
    category: "Beginnen",
    slug: "producten-toevoegen",
    title: "Producten en diensten toevoegen",
    summary: "Zet je vaste prijzen in weFactly, zodat je ze niet steeds opnieuw hoeft te typen.",
    steps: [
      ["Open Producten en kies Nieuw product", "Een dienst of uurtarief voeg je op dezelfde manier toe."],
      ["Vul de naam en omschrijving in", "De omschrijving komt op je offertes en facturen te staan."],
      ["Vul de prijs in", "Typ de prijs met of zonder btw. weFactly rekent de andere uit."],
      ["Kies een eenheid", "Bijvoorbeeld stuk, uur of meter. Eigen eenheden maak je bij Instellingen > Eenheden."],
    ],
  },
  {
    category: "Offertes en facturen",
    slug: "offerte-maken-en-factureren",
    title: "Van offerte naar factuur",
    summary: "Verstuur een offerte en maak er een factuur van als je klant akkoord is.",
    steps: [
      ["Open Offertes en kies Nieuwe offerte", "Kies de klant, vul de regels in en sla de offerte op als concept."],
      ["Kies Versturen per e-mail", "Je klant krijgt de offerte als pdf. De offerte staat daarna op Wacht op antwoord."],
      ["Leg het antwoord vast", "Kies Geaccepteerd of Afgewezen zodra je iets hoort."],
      ["Kies Factuur maken", "De regels, prijzen en btw staan al in de nieuwe factuur. Je kunt ze nog aanpassen."],
    ],
    tip: ["Automatisch herinneren", "Bij Instellingen > Herinneringen kun je instellen dat je klant een bericht krijgt als de offerte bijna verloopt."],
  },
  {
    category: "Offertes en facturen",
    slug: "aanbetaling-vragen",
    title: "Een aanbetaling vragen",
    summary: "Laat je klant eerst een deel betalen, met een eigen betaaldatum.",
    steps: [
      ["Maak een nieuwe factuur", "Of open een concept dat je al had."],
      ["Vul bij Aanbetaling een percentage in", "Bijvoorbeeld 50. Laat het leeg als je geen aanbetaling wilt."],
      ["Kies binnen hoeveel dagen de aanbetaling binnen moet zijn", "De rest volgt binnen de gewone betaaltermijn."],
      ["Verstuur de factuur", "Beide bedragen en datums staan op de pdf en in de mail."],
    ],
  },
  {
    category: "Offertes en facturen",
    slug: "factuur-corrigeren-met-creditnota",
    title: "Een factuur corrigeren met een creditnota",
    summary: "Een definitieve factuur pas je niet aan. Je crediteert hem en maakt daarna een nieuwe.",
    steps: [
      ["Open Facturen en kies Creditnota", "Zoek de factuur op nummer of op klant."],
      ["Kies Concept maken", "Er komt een concept klaar te staan met dezelfde regels en negatieve aantallen."],
      ["Pas de regels aan als dat nodig is", "Wil je maar een deel crediteren, haal de andere regels dan weg."],
      ["Maak de creditnota definitief en verstuur hem", "Staat er nog een bedrag open op de factuur, dan verrekent weFactly dat meteen."],
      ["Maak een nieuwe factuur", "Kies bij de oude factuur Dupliceren, dan hoef je niet alles opnieuw in te vullen."],
    ],
    tip: ["Een creditnota telt niet mee", "Je kunt een fout altijd herstellen, ook als je gratis facturen voor deze maand op zijn."],
  },
  {
    category: "Offertes en facturen",
    slug: "factuurnummers-instellen",
    title: "Je factuurnummers instellen",
    summary: "Kies hoe een nummer eruitziet en met welk nummer je verdergaat.",
    intro: "<p>Stap je over van een ander programma? Dan kun je verdergaan waar je was gebleven, zodat je nummers blijven doorlopen.</p>",
    steps: [
      ["Ga naar Instellingen > Nummering", "Je ziet een eigen reeks per onderdeel, zoals offertes en facturen."],
      ["Kies een voorvoegsel en het aantal cijfers", "Het voorbeeld laat meteen zien hoe het nummer eruitziet."],
      ["Vul het volgende nummer in", "Was je laatste factuur nummer 41, vul dan 42 in."],
      ["Kies of het jaartal in het nummer staat", "De reeks begint dan elk jaar opnieuw bij 1."],
    ],
  },
  {
    category: "Betaald krijgen",
    slug: "online-laten-betalen-met-mollie",
    title: "Facturen online laten betalen",
    summary: "Koppel je eigen Mollie-account. Je klant betaalt dan met een knop of QR-code.",
    steps: [
      ["Maak een account bij Mollie", "Zet daar iDEAL aan. Mollie controleert eerst je gegevens."],
      ["Kopieer de Live API-sleutel", "Je vindt hem in het Mollie-dashboard bij API-sleutels. Wil je eerst proberen, neem dan de Test API-sleutel."],
      ["Ga naar Instellingen > Online betalen", "Plak de sleutel en kies Opslaan."],
      ["Verstuur een factuur", "In de mail staan nu een betaalknop en een QR-code. Na de betaling staat de factuur vanzelf op betaald."],
    ],
    tip: ["Wat kost het?", "Het geld gaat rechtstreeks naar jouw Mollie-account. Mollie rekent kosten per betaling. weFactly rekent daar niets bovenop."],
  },
  {
    category: "Betaald krijgen",
    slug: "automatisch-herinneren",
    title: "Automatisch herinneringen versturen",
    summary: "Kies na hoeveel dagen je klant een herinnering of aanmaning krijgt.",
    steps: [
      ["Ga naar Instellingen > Herinneringen", "Automatisch versturen staat uit tot jij het aanzet."],
      ["Vul de dagen in", "Je telt vanaf de uiterste betaaldatum. Laat een stap leeg om hem over te slaan."],
      ["Zet Automatisch versturen aan", "Dit geldt voor facturen die je met weFactly hebt gemaild."],
      ["Pas de teksten aan", "Dat doe je bij Instellingen > Mailteksten. Elke stap heeft een eigen tekst."],
    ],
    body: "<h2>Eén klant overslaan</h2><p>Wil je een klant niet automatisch herinneren? Zet dan bij die klant <strong>Automatische herinneringen</strong> uit. Zelf een herinnering sturen kan altijd: kies bij de factuur <strong>Herinnering of aanmaning</strong>.</p><h2>Zodra er is betaald</h2><p>weFactly stopt vanzelf met herinneren. Betaalt je klant via de bank, leg de betaling dan zelf vast.</p>",
  },
  {
    category: "Betaald krijgen",
    slug: "betaling-vastleggen",
    title: "Een betaling vastleggen",
    summary: "Heeft je klant geld overgemaakt? Zet de factuur op betaald, helemaal of voor een deel.",
    steps: [
      ["Open Facturen en zoek de factuur", "Kies daar Betaling vastleggen."],
      ["Controleer het bedrag", "Het hele openstaande bedrag staat al ingevuld. Vul minder in bij een deelbetaling."],
      ["Kies de datum en hoe er is betaald", "Je kunt er ook een opmerking bij zetten."],
      ["Bedank je klant als je dat wilt", "Na het opslaan zie je de mail en kun je die nog aanpassen."],
    ],
    tip: ["Verkeerd geklikt?", "Kies bij de factuur Betaling ongedaan maken. Het bedrag staat dan weer open."],
  },
  {
    category: "Instellingen en team",
    slug: "mailen-vanaf-je-eigen-adres",
    title: "Mailen vanaf je eigen adres",
    summary: "Verstuur offertes en facturen via Gmail, Microsoft 365 of je eigen mailserver.",
    steps: [
      ["Ga naar Instellingen > E-mail", "Kies welke mail je gebruikt."],
      ["Volg de uitleg op het scherm", "Bij Gmail maak je een app-wachtwoord. Bij Microsoft log je in. Bij een eigen mailserver vul je de gegevens van je provider in."],
      ["Kies Opslaan en stuur een testmail", "Komt hij aan, dan ben je klaar."],
    ],
    body: "<h2>Komt een mail niet aan?</h2><p>Bij <strong>Instellingen &gt; Logboek</strong> zie je elke verstuurde mail terug, met het antwoord van de mailserver. Vraag je klant ook om bij de ongewenste mail te kijken.</p>",
  },
  {
    category: "Instellingen en team",
    slug: "mailteksten-aanpassen",
    title: "Je eigen mailteksten maken",
    summary: "Schrijf elke mail zoals jij praat en kies je eigen kleuren.",
    steps: [
      ["Ga naar Instellingen > Mailteksten", "Je ziet alle mails die weFactly voor je kan versturen."],
      ["Kies Bewerken bij een mail", "Pas het onderwerp en de tekst aan."],
      ["Gebruik invulwoorden", "Klik er een aan om hem in de tekst te zetten. weFactly vult bijvoorbeeld de naam, het nummer en het bedrag voor je in."],
      ["Sla de tekst op", "Wil je terug, kies dan Standaardtekst terugzetten."],
    ],
  },
  {
    category: "Instellingen en team",
    slug: "collega-uitnodigen",
    title: "Een collega uitnodigen",
    summary: "Werk samen in dezelfde administratie, elk met een eigen account en rol.",
    steps: [
      ["Ga naar Instellingen > Gebruikers", "Kies Gebruiker uitnodigen."],
      ["Vul het e-mailadres in en kies een rol", "Een beheerder kan ook instellingen wijzigen. Een medewerker niet."],
      ["Verstuur de uitnodiging", "Je collega krijgt een mail met een link. Is er nog geen e-mail ingesteld, dan krijg je een link om zelf door te sturen."],
    ],
    tip: ["Gaat er iemand weg?", "Verwijder de gebruiker bij Gebruikers. De facturen en offertes die diegene maakte, blijven staan."],
  },
  {
    category: "Instellingen en team",
    slug: "administratie-downloaden",
    title: "Je administratie downloaden",
    summary: "Download al je gegevens in één bestand, voor jezelf of voor je boekhouder.",
    steps: [
      ["Ga naar Instellingen > Back-up", "Alleen een eigenaar of beheerder kan downloaden."],
      ["Kies Back-up downloaden", "Kies één jaar of alles."],
      ["Bewaar het bestand op een veilige plek", "Er staan gegevens van je klanten in."],
    ],
    body: "<h2>Dit zit erin</h2><ul><li>Een Excel-bestand met klanten, producten, offertes, facturen, btw en betalingen</li><li>Dezelfde gegevens als losse CSV-bestanden</li><li>Al je facturen en verstuurde offertes als pdf</li></ul>",
  },
];

const factuurBron = "https://ondernemersplein.overheid.nl/wetten-en-regels/facturen-maken-en-versturen/";
const incassoBron = "https://www.rijksoverheid.nl/vraag-en-antwoord/schulden/hoogte-incassokosten";
const renteBron = "https://www.rijksoverheid.nl/vraag-en-antwoord/schulden/hoogte-wettelijke-rente";
const termijnBron = "https://ondernemersplein.overheid.nl/wetten-en-regels/betalingstermijn-incassokosten-en-wettelijke-rente/";
const stappenBron = "https://ondernemersplein.overheid.nl/geldzaken-en-belastingen/cashflow/stappenplan-klant-betaalt-factuur-niet/";

/** Regels en bedragen gecontroleerd op de officiële pagina's op 30 december 2026. */
const posts: Omit<StarterArticle, "category">[] = [
  {
    slug: "wat-moet-er-op-een-factuur-staan",
    title: "Wat moet er op een factuur staan?",
    summary: "De verplichte gegevens op een rij, met de regels voor nummers, versturen en bewaren.",
    intro: `<p>Een factuur moet aan een paar regels voldoen. Mist er iets, dan kan je klant om een nieuwe vragen. Dit zijn de gegevens die erop horen, volgens <a href="${factuurBron}">Ondernemersplein</a> van de overheid.</p><h2>Verplicht op elke factuur</h2><ul><li>Je bedrijfsnaam en volledige zakelijke adres</li><li>Je btw-identificatienummer</li><li>Je KVK-nummer, als je in het Handelsregister staat</li><li>De naam en het adres van je klant</li><li>De factuurdatum en het factuurnummer</li><li>De datum waarop je hebt geleverd</li><li>Wat je hebt geleverd en hoeveel</li><li>Het btw-tarief en het btw-bedrag</li></ul><h2>Nummers lopen door</h2><p>Factuurnummers volgen elkaar op en elk nummer komt maar één keer voor. Een verkeerd nummer moet je herstellen.</p><h2>Kleine bedragen</h2><p>Is het bedrag niet hoger dan € 100 inclusief btw? Dan mag je een vereenvoudigde factuur maken, met minder gegevens. Dat mag ook bij een creditfactuur.</p><h2>Op tijd versturen</h2><p>Verstuur je factuur uiterlijk op de 15e dag van de maand na de maand waarin je hebt geleverd.</p><h2>Zeven jaar bewaren</h2><p>Je bewaart facturen 7 jaar. Gaat het om onroerend goed, zoals een pand, dan is het 10 jaar. Digitaal bewaren mag, als het bestand een juiste en volledige weergave is.</p>`,
    tip: ["In weFactly", "Vul je gegevens één keer in bij Instellingen > Bedrijf. weFactly zet ze op elke factuur en laat de nummers vanzelf doorlopen."],
    body: "<p>Lees ook hoe je <a href=\"/kennisbank/je-eerste-factuur-maken\">je eerste factuur maakt</a>. Twijfel je of iets voor jouw bedrijf geldt? Vraag het dan aan je boekhouder of de Belastingdienst.</p>",
  },
  {
    slug: "klant-betaalt-niet",
    title: "Je klant betaalt niet. Wat nu?",
    summary: "Eerst bellen, dan herinneren. En pas daarna kosten rekenen. Zo pak je het netjes aan.",
    intro: `<p>Een factuur die te laat wordt betaald, is vervelend. Vaak is hij gewoon vergeten. Begin daarom rustig en word stap voor stap duidelijker. Deze volgorde komt van <a href="${stappenBron}">Ondernemersplein</a> van de overheid.</p>`,
    steps: [
      ["Bel je klant", "Vraag of de factuur is aangekomen en wanneer je de betaling kunt verwachten."],
      ["Stuur een herinnering", "Doe de factuur er opnieuw bij, zodat je klant meteen kan betalen."],
      ["Stuur een aanmaning", "Geef nog 14 dagen de tijd en vertel welke kosten je klant daarna betaalt."],
      ["Spreek een regeling af als dat helpt", "In delen betalen is vaak beter dan wachten."],
      ["Schakel hulp in", "Een incassobureau, deurwaarder of advocaat kan het van je overnemen."],
    ],
    body: `<h2>Is je klant een particulier?</h2><p>Dan moet je eerst een aanmaning sturen zonder kosten. Pas als je klant daarna nog niet betaalt, mag je incassokosten rekenen.</p><h2>Hoeveel mag je rekenen?</h2><p>De overheid heeft een maximum bepaald. Over de eerste € 2.500 is dat 15%, met een minimum van € 40. Over het bedrag daarboven gelden lagere percentages. Alle tarieven staan bij <a href="${incassoBron}">Rijksoverheid</a>.</p><p>Daarnaast mag je wettelijke rente vragen. Dat percentage verandert regelmatig en is voor bedrijven anders dan voor particulieren. Bekijk <a href="${renteBron}">het percentage van nu</a>.</p><h2>Welke betaaltermijn geldt er?</h2><p>Heb je met een bedrijf niets afgesproken, dan geldt 30 dagen. Je mag samen maximaal 60 dagen afspreken. Langer kan alleen als het voor geen van beide nadelig is. Grote bedrijven moeten kleinere bedrijven binnen 30 dagen betalen. Lees meer bij <a href="${termijnBron}">Ondernemersplein</a>.</p><h2>Laat het vanzelf gaan</h2><p>In weFactly stel je één keer in wanneer een herinnering of aanmaning de deur uitgaat. Lees hoe je <a href="/kennisbank/automatisch-herinneren">automatisch herinneringen verstuurt</a>.</p>`,
  },
];

const content = ({ intro, steps, body, tip }: Pick<StarterArticle, "intro" | "steps" | "body" | "tip">) =>
  page(
    ...(intro ? [["RichText", { body: intro }] as ["RichText", { body: string }]] : []),
    ...(steps ? [["Steps", { title: "", items: steps.map(([title, text]) => ({ title, text, image: null })) }] as ["Steps", { title: string; items: { title: string; text: string; image: null }[] }]] : []),
    ...(tip ? [["Tip", { title: tip[0], text: tip[1] }] as ["Tip", { title: string; text: string }]] : []),
    ...(body ? [["RichText", { body }] as ["RichText", { body: string }]] : []),
  );

export const starterArticles = articles.map(({ category, slug, title, summary, ...rest }) => ({ category, slug, title, summary, content: content(rest) }));
export const starterPosts = posts.map(({ slug, title, summary, ...rest }) => ({ slug, title, summary, content: content(rest) }));

export const starterQuestions: { category: string; question: string; answer: string; moreHref?: string }[] = [
  { category: "Beginnen", question: "Hoe snel kan ik mijn eerste factuur versturen?", answer: "Meestal binnen een paar minuten. Je maakt een account, vult je bedrijfsgegevens in, voegt een klant toe en maakt de factuur.", moreHref: "/kennisbank/je-eerste-factuur-maken" },
  { category: "Beginnen", question: "Moet ik iets van boekhouden weten?", answer: "Nee. weFactly rekent de btw uit, zet je gegevens op de factuur en laat de nummers doorlopen. Voor je btw-aangifte en jaarcijfers gebruik je de cijfers uit weFactly of vraag je je boekhouder." },
  { category: "Beginnen", question: "Kan ik overstappen vanuit een ander programma?", answer: "Ja. Je kunt verdergaan met je eigen factuurnummers. Klanten en producten voer je nu nog zelf in, want importeren kan nog niet.", moreHref: "/kennisbank/factuurnummers-instellen" },
  { category: "Beginnen", question: "Werkt weFactly ook op mijn telefoon?", answer: "Ja, in de browser van je telefoon of tablet. Je hoeft niets te installeren." },
  { category: "Beginnen", question: "Kan ik meer dan één bedrijf beheren?", answer: "Ja. Je wisselt van bedrijf in hetzelfde account. Elk bedrijf heeft eigen klanten, facturen, instellingen en een eigen pakket." },
  { category: "Prijzen en betalen", question: "Is het echt onbeperkt voor € [prijs] per jaar?", answer: "Ja. Met Basis maak je zoveel facturen als je wilt, voor zoveel klanten als je wilt. De prijs is exclusief btw.", moreHref: "/prijzen" },
  { category: "Prijzen en betalen", question: "Wat krijg ik gratis?", answer: "Alle functies, en tot [gratis] definitieve facturen per maand. Offertes en concepten maak je zoveel als je wilt." },
  { category: "Prijzen en betalen", question: "Wat gebeurt er als mijn gratis facturen op zijn?", answer: "Je kunt nog steeds concepten en offertes maken. Een factuur definitief maken kan weer vanaf de eerste dag van de volgende maand, of meteen als je Basis kiest." },
  { category: "Prijzen en betalen", question: "Waarom is per maand betalen duurder?", answer: "Bij elke betaling rekent onze betaalprovider kosten. Betaal je één keer per jaar, dan zijn die kosten het laagst." },
  { category: "Prijzen en betalen", question: "Kan ik op elk moment opzeggen?", answer: "Ja, bij Instellingen > Pakket. Je houdt je pakket tot het einde van de periode die je hebt betaald. Daarna ga je terug naar Gratis en blijven je gegevens bewaard." },
  { category: "Facturen", question: "Kan ik een verstuurde factuur nog aanpassen?", answer: "Nee, een definitieve factuur ligt vast. Je maakt een creditnota en daarna een nieuwe factuur.", moreHref: "/kennisbank/factuur-corrigeren-met-creditnota" },
  { category: "Facturen", question: "Kan mijn klant online betalen?", answer: "Ja, als je je eigen Mollie-account koppelt. In de mail staan dan een betaalknop en een QR-code.", moreHref: "/kennisbank/online-laten-betalen-met-mollie" },
  { category: "Facturen", question: "Kan ik facturen vanaf mijn eigen e-mailadres versturen?", answer: "Ja, via Gmail, Microsoft 365 of je eigen mailserver.", moreHref: "/kennisbank/mailen-vanaf-je-eigen-adres" },
  { category: "Facturen", question: "Worden herinneringen vanzelf verstuurd?", answer: "Alleen als jij dat aanzet. Je kiest zelf na hoeveel dagen en met welke tekst.", moreHref: "/kennisbank/automatisch-herinneren" },
  { category: "Facturen", question: "Kan ik terugkerende facturen automatisch versturen?", answer: "Nog niet. Een module voor abonnementen staat op de planning. Tot die tijd kun je een factuur met één klik dupliceren." },
  { category: "Je gegevens", question: "Van wie zijn mijn gegevens?", answer: "Van jou. Je downloadt je hele administratie wanneer je wilt, als Excel, CSV en pdf.", moreHref: "/kennisbank/administratie-downloaden" },
  { category: "Je gegevens", question: "Kan iemand van weFactly in mijn administratie kijken?", answer: "Een beheerder van weFactly kan meekijken, bijvoorbeeld om je te helpen, en geeft daar altijd een reden bij. Je ziet het meteen op je scherm en kunt het later terugzien bij Instellingen > Gebruikers." },
  { category: "Je gegevens", question: "Wat zien mijn collega's?", answer: "Iedereen die je uitnodigt, werkt in dezelfde administratie. Alleen een eigenaar of beheerder kan instellingen wijzigen en alles downloaden.", moreHref: "/kennisbank/collega-uitnodigen" },
  { category: "Je gegevens", question: "Wat gebeurt er met mijn gegevens als ik weFactly een tijd niet gebruik?", answer: "Ze blijven staan. Logt er heel lang niemand in, dan krijg je eerst een bericht van ons." },
  { category: "Zelf installeren", question: "Kan ik weFactly op mijn eigen server zetten?", answer: "Ja. weFactly is open source, onder de AGPL-licentie. Je installeert het gratis zelf, met alle functies en zonder limiet." },
  { category: "Zelf installeren", question: "Wat moet ik dan zelf regelen?", answer: "De server, de updates, de beveiliging en de back-ups. De uitleg staat bij de broncode op GitHub." },
  { category: "Zelf installeren", question: "Mag ik de code aanpassen?", answer: "Ja. Bied je jouw aangepaste versie via internet aan anderen aan, dan moet je hun ook jouw code geven. Dat hoort bij de AGPL-licentie." },
];
