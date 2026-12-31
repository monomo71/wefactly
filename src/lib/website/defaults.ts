import type { BlockProps, BlockType } from "@/components/site/blocks";

import { disclaimerText, privacyShort, privacyText, processingText, termsShort, termsText } from "./legal";
import { ARTICLES_SLUG, POSTS_SLUG, QUESTIONS_SLUG, type SiteContent } from "./shared";

/** Waarmee een nieuw blok, een nieuwe pagina en een nieuwe website beginnen. [prijs], [gratis], [jaar] en [bedrijf] vult de website zelf in. */

const start = { label: "Begin gratis", href: "/registreren" };
const none = { label: "", href: "" };

export const blockDefaults: { [Type in BlockType]: BlockProps[Type] } = {
  Hero: {
    title: "Onbeperkt factureren. € [prijs] per jaar.",
    text: "Maak offertes en facturen, laat je klanten online betalen en zie hoe je bedrijf ervoor staat. Heb je meer nodig? Dan zet je een module aan.",
    action: start,
    secondAction: { label: "Bekijk de prijzen", href: "/#prijzen" },
    note: "Gratis tot [gratis] facturen per maand. Je hebt geen betaalgegevens nodig.",
    image: null,
  },
  PageTitle: { title: "Titel van de pagina", text: "Vertel in één of twee zinnen waar deze pagina over gaat." },
  Savings: { anchor: "", title: "€ [prijs]. Per jaar, niet per maand.", text: "Bij veel programma's betaal je dit bedrag elke maand, en kost meer facturen sturen meer geld. Bij ons stuur je er zoveel als je wilt." },
  Features: {
    anchor: "functies",
    title: "De basis is al compleet",
    text: "Geen uitgeklede startversie. Dit zit er vanaf de eerste dag in, voor iedereen.",
    items: [
      { title: "Van offerte naar factuur met één klik", text: "Is je klant akkoord? Dan maak je er meteen een factuur van. De regels, prijzen en btw staan er al in.", picture: "quote", image: null, band: "orange", isWide: true },
      { title: "Je klant betaalt meteen", text: "Een betaalknop en QR-code in de mail, via je eigen Mollie-account. De factuur springt vanzelf op betaald.", picture: "pay", image: null, band: "pink", isWide: false },
      { title: "Herinneren gaat vanzelf", text: "Jij kiest na hoeveel dagen en met welke tekst. weFactly verstuurt ze en stopt zodra er is betaald.", picture: "reminders", image: null, band: "purple", isWide: false },
      { title: "Je ziet hoe het gaat", text: "Je omzet, je beste producten en wie nog moet betalen. In een indeling die je zelf kiest.", picture: "revenue", image: null, band: "blue", isWide: true },
    ],
    more: [
      { name: "Je eigen mailadres", text: "Verstuur facturen vanaf je eigen adres, via Gmail, Microsoft 365 of je eigen mailserver." },
      { name: "Klanten en contactpersonen", text: "Meerdere contactpersonen per klant, met notities en eigen klantgroepen." },
      { name: "Producten", text: "Vaste prijzen, eenheden en afbeeldingen, in- en exclusief btw." },
      { name: "Creditfacturen", text: "Een fout herstel je netjes, met doorlopende nummers." },
      { name: "Meerdere gebruikers", text: "Nodig collega's uit en bepaal wat ze mogen." },
      { name: "Je gegevens blijven van jou", text: "Download je hele administratie wanneer je wilt: Excel, CSV en alle pdf's." },
    ],
    link: { label: "Bekijk alle functies", href: "/functies" },
  },
  FeatureList: {
    anchor: "",
    title: "Alles op een rij",
    text: "Dit zit in elk pakket, ook in Gratis.",
    groups: [
      {
        title: "Offertes en facturen",
        items: [
          { name: "Van offerte naar factuur", text: "Regels, prijzen en btw gaan vanzelf mee." },
          { name: "Doorlopende nummers", text: "Je kiest zelf hoe een nummer eruitziet. weFactly telt door." },
          { name: "Pdf met je eigen logo", text: "Je kiest hoe groot het logo op de pagina staat." },
          { name: "Creditfacturen", text: "Herstel een fout of geef geld terug. Het bedrag wordt meteen verrekend." },
          { name: "Dupliceren", text: "Maak in één klik een kopie van een offerte of factuur." },
          { name: "Aanbetalingen", text: "Vraag eerst een deel, met een eigen betaaldatum." },
        ],
      },
      {
        title: "Betaald krijgen",
        items: [
          { name: "Online betalen", text: "Een betaalknop en QR-code in de mail, via je eigen Mollie-account." },
          { name: "Herinneringen en aanmaningen", text: "Automatisch of met de hand, met je eigen dagen en teksten." },
          { name: "Deelbetalingen", text: "Op de factuur staat wat er is betaald en wat er nog openstaat." },
          { name: "Bedankmail", text: "Je klant krijgt na een online betaling vanzelf een bericht." },
        ],
      },
      {
        title: "Mailen",
        items: [
          { name: "Vanaf je eigen adres", text: "Via Gmail, Microsoft 365 of je eigen mailserver." },
          { name: "Je eigen teksten en kleuren", text: "Met invulwoorden voor bijvoorbeeld de naam en het bedrag." },
          { name: "Logboek", text: "Zie elke verstuurde mail terug, met de pdf die erbij zat." },
          { name: "Apart adres voor facturen", text: "Stuur facturen naar de administratie van je klant." },
        ],
      },
      {
        title: "Klanten en producten",
        items: [
          { name: "Meerdere contactpersonen", text: "Per klant, elk met eigen gegevens en notities." },
          { name: "Klantgroepen", text: "Verdeel je klanten zoals het jou uitkomt." },
          { name: "Zakelijk en particulier", text: "Een particulier krijgt nooit extra kosten bij een herinnering." },
          { name: "Producten", text: "Met afbeelding, eenheid en prijs in- of exclusief btw." },
        ],
      },
      {
        title: "Overzicht",
        items: [
          { name: "Je eigen dashboard", text: "Versleep tegels, maak ze breder of verberg ze." },
          { name: "Omzet vergelijken", text: "Per week, maand, kwartaal of jaar, naast een eerdere periode." },
          { name: "Wat aandacht nodig heeft", text: "Je ziet welke facturen te laat zijn en wat je kunt doen." },
          { name: "Beste klanten en producten", text: "Zie waar je omzet vandaan komt." },
        ],
      },
      {
        title: "Samenwerken en gegevens",
        items: [
          { name: "Collega's uitnodigen", text: "Geef iedereen een eigen rol." },
          { name: "Meerdere bedrijven", text: "Wissel van bedrijf in hetzelfde account." },
          { name: "Je administratie downloaden", text: "Excel, CSV en alle pdf's, van één jaar of alles." },
          { name: "Hulp in de app", text: "Stel een vraag of stuur een idee, met een schermafbeelding erbij." },
        ],
      },
    ],
  },
  ModuleBuilder: {
    anchor: "modules",
    title: "Bouw je eigen weFactly",
    text: "Je betaalt nooit voor functies die je niet gebruikt. Zet aan wat je nodig hebt en weer uit als het niet meer hoeft. Probeer het hier.",
    note: "Deze modules staan op de planning en zijn nog niet te koop.",
  },
  Audience: {
    anchor: "",
    title: "Klein begonnen of al groot",
    items: [
      { title: "Je werkt voor jezelf", text: "Binnen een paar minuten staat je eerste factuur klaar. Je hoeft niets van boekhouden te weten.", points: [{ text: "Gratis beginnen" }, { text: "Btw en nummers kloppen vanzelf" }, { text: "Verstuur vanaf je eigen mailadres" }] },
      { title: "Je werkt met een team", text: "Het blijft overzichtelijk als het drukker wordt, en de prijs blijft gelijk.", points: [{ text: "Onbeperkt facturen en klanten" }, { text: "Collega's met eigen rechten" }, { text: "Meerdere bedrijven in één account" }] },
    ],
  },
  Pricing: {
    anchor: "prijzen",
    title: "Eerlijk, en makkelijk te onthouden",
    text: "Begin gratis. Stuur je meer facturen, dan neem je Basis. Daarna is er geen limiet meer.",
    note: "Prijzen exclusief btw. Per kwartaal of per maand is duurder, omdat elke betaling ons geld kost.",
    link: { label: "Vergelijk de pakketten", href: "/prijzen#vergelijken" },
  },
  PlanTable: {
    anchor: "vergelijken",
    title: "Je betaalt niet voor functies",
    text: "Alles zit in elk pakket. Het verschil is hoeveel facturen je per maand maakt. Prijzen zijn exclusief btw.",
    rows: ["Offertes", "Onbeperkt klanten en producten", "Betaalknop en QR-code via Mollie", "Automatische herinneringen", "Mailen vanaf je eigen adres", "Eigen mailteksten en kleuren", "Creditfacturen en deelbetalingen", "Dashboard met omzet", "Collega's met eigen rollen", "Meerdere bedrijven", "Je administratie downloaden", "Hulp van weFactly"].map((name) => ({ name })),
  },
  Questions: {
    anchor: "vragen",
    title: "Goed om te weten",
    items: [
      { question: "Is het echt onbeperkt?", answer: "Ja. Met Basis stuur je zoveel facturen als je wilt, naar zoveel klanten als je wilt. De prijs verandert daar niet door." },
      { question: "Wat als ik gratis begin en meer facturen nodig heb?", answer: "Dan stap je over op Basis en ga je meteen verder. Alles wat je al had gemaakt, blijft staan. Offertes en concepten kun je altijd blijven maken." },
      { question: "Kan ik weer weg met mijn gegevens?", answer: "Altijd. Je downloadt je hele administratie zelf: een Excel-bestand, losse CSV-bestanden en al je facturen en offertes als pdf." },
      { question: "Wat gebeurt er als ik opzeg?", answer: "Je houdt je pakket tot het einde van de periode die je hebt betaald. Daarna ga je terug naar Gratis en blijven al je gegevens bewaard." },
      { question: "Kan ik weFactly op mijn eigen server zetten?", answer: "Ja. weFactly is open source. Je kunt het gratis zelf installeren, met alle modules en zonder limiet. Je zorgt dan zelf voor de server en de back-ups." },
    ],
  },
  RichText: { anchor: "", body: "<h2>Tussenkop</h2><p>Schrijf hier je tekst.</p>", surface: "white" },
  ImageText: { anchor: "", title: "Een kop bij het beeld", body: "<p>Vertel hier wat de bezoeker ziet en wat die eraan heeft.</p>", action: none, image: null, imageSide: "right", surface: "white" },
  ImageBlock: { image: null, caption: "", width: "page" },
  Steps: { anchor: "", title: "Zo doe je dat", items: [{ title: "Eerste stap", text: "Wat moet iemand doen?", image: null }, { title: "Tweede stap", text: "En daarna?", image: null }] },
  Tip: { title: "Goed om te weten", text: "Een korte tip of waarschuwing." },
  KnowledgeIndex: { title: "Hoe kunnen we je helpen?", text: "Uitleg over alles in weFactly, stap voor stap." },
  QuestionIndex: { title: "Veelgestelde vragen", text: "Typ een woord of blader door de rubrieken." },
  PostIndex: { anchor: "", title: "Lees ook", count: "3" },
  Changelog: {},
  CookieList: {},
  CompanyDetails: { anchor: "gegevens", title: "Onze gegevens", isLarge: false },
  ContactForm: { anchor: "bericht", title: "Stuur ons een bericht", text: "Vertel waar het over gaat. We antwoorden per mail." },
  Newsletter: { anchor: "", title: "Slimmer factureren, af en toe in je mail", text: "Nieuws over weFactly en tips waar je als ondernemer iets aan hebt." },
  Closing: { anchor: "", title: "Je eerste factuur kan vandaag de deur uit", text: "Maak een account, vul je bedrijfsgegevens in en verstuur.", action: start },
  SiteHeader: {
    links: [
      { label: "Functies", href: "/#functies" },
      { label: "Modules", href: "/#modules" },
      { label: "Prijzen", href: "/#prijzen" },
      { label: "Kennisbank", href: "/kennisbank" },
      { label: "Blog", href: "/blog" },
    ],
    login: { label: "Inloggen", href: "/inloggen" },
    action: start,
  },
  SiteFooter: {
    statement: "Factureren zoals jij het wilt.",
    columns: [
      { title: "Product", links: [{ label: "Alle functies", href: "/functies" }, { label: "Modules", href: "/#modules" }, { label: "Prijzen vergelijken", href: "/prijzen" }, { label: "Wijzigingen", href: "/wijzigingen" }] },
      { title: "Hulp", links: [{ label: "Kennisbank", href: "/kennisbank" }, { label: "Veelgestelde vragen", href: "/veelgestelde-vragen" }, { label: "Contact", href: "/contact" }] },
      { title: "weFactly", links: [{ label: "Blog", href: "/blog" }, { label: "Broncode op GitHub", href: "https://github.com/monomo71/wefactly" }, { label: "Inloggen", href: "/inloggen" }] },
    ],
    newsletterTitle: "Blijf op de hoogte",
    newsletterText: "Nieuwe functies en tips over factureren, af en toe in je mail.",
    bottom: "© [jaar] [bedrijf]. Prijzen exclusief btw.",
    bottomLinks: [{ label: "Voorwaarden", href: "/voorwaarden" }, { label: "Privacy", href: "/privacy" }, { label: "Cookies", href: "/cookies" }, { label: "Disclaimer", href: "/disclaimer" }],
  },
};

/** Zet een pagina in elkaar. Per blok het type, of het type met teksten die anders zijn dan de standaard. */
type Start = BlockType | { [Type in BlockType]: [Type, Partial<BlockProps[Type]>] }[BlockType];
export const page = (...starts: Start[]): SiteContent => ({
  version: 1,
  root: { props: {} },
  content: starts.map((start, index) => {
    const [type, own] = typeof start === "string" ? [start, {}] : start;
    return { type, props: { ...structuredClone(blockDefaults[type]), ...own, id: `${type}-${index + 1}` } };
  }),
});

export const frameTemplate = page("SiteHeader", "SiteFooter");

const pricesPage = page(
  ["PageTitle", { title: "Eén prijs. Alles erin.", text: "Begin gratis en betaal pas als je meer facturen stuurt. Je krijgt vanaf de eerste dag alle functies." }],
  ["Pricing", { anchor: "", title: "Kies hoe je begint", text: "Overstappen kan altijd. Alles wat je hebt gemaakt, blijft staan.", link: none }],
  "PlanTable",
  "Savings",
  [
    "Questions",
    {
      title: "Over betalen",
      items: [
        { question: "Wat telt mee als factuur?", answer: "Alleen facturen die je definitief maakt. Offertes, concepten en creditfacturen tellen niet mee." },
        { question: "Waarom is per maand betalen duurder?", answer: "Bij elke betaling rekent onze betaalprovider kosten. Twaalf kleine betalingen kosten dus meer dan één. Betaal je per jaar, dan betaal je die kosten niet." },
        { question: "Wordt mijn pakket vanzelf verlengd?", answer: "Ja. Een week voor elke afschrijving krijg je een bericht. Opzeggen doe je zelf in de app." },
        { question: "Wat gebeurt er als ik opzeg?", answer: "Je houdt je pakket tot het einde van de periode die je hebt betaald. Daarna ga je terug naar Gratis en blijven al je gegevens bewaard." },
        { question: "Wat als een betaling mislukt?", answer: "Je krijgt meteen bericht en een paar dagen de tijd om opnieuw te betalen. In die tijd blijft alles werken." },
        { question: "Krijg ik een factuur?", answer: "Ja, na elke betaling per mail." },
      ],
    },
  ],
  "Closing",
);
const featuresPage = page(
  ["PageTitle", { title: "Alles wat je nodig hebt om te factureren", text: "Van de eerste offerte tot de laatste betaling. Alle functies zitten in elk pakket, ook in Gratis." }],
  [
    "Features",
    {
      anchor: "",
      title: "Past bij hoe jij werkt",
      text: "Je klanten zien jouw bedrijf. Je collega's zien wat ze nodig hebben.",
      items: [
        { title: "Mails die klinken als jij", text: "Schrijf je eigen teksten en kies je eigen kleuren. De naam, het nummer en het bedrag vult weFactly in.", picture: "mail", image: null, band: "blue", isWide: true },
        { title: "Je kent je klanten", text: "Contactpersonen, notities en alle facturen staan bij elkaar op één kaart.", picture: "customer", image: null, band: "purple", isWide: false },
        { title: "Samen met je collega's", text: "Nodig ze uit en geef iedereen een eigen rol.", picture: "team", image: null, band: "orange", isWide: false },
        { title: "Je kunt altijd bij je gegevens", text: "Download je hele administratie, van één jaar of van alles. Handig voor je boekhouder.", picture: "download", image: null, band: "pink", isWide: true },
      ],
      more: [],
      link: none,
    },
  ],
  "FeatureList",
  "ModuleBuilder",
  "Closing",
);

export const pageTemplates = {
  text: { label: "Gewone pagina", description: "Een titel en vrije tekst. Goed voor voorwaarden of contact.", content: page("PageTitle", "RichText") },
  landing: { label: "Landingspagina", description: "Kop met beeld, functies, prijzen, vragen en een laatste oproep.", content: page("Hero", "Features", "Pricing", "Questions", "Closing") },
  prices: { label: "Prijzen", description: "Prijzen, pakketten naast elkaar, rekenhulp en vragen over betalen.", content: pricesPage },
  features: { label: "Functies", description: "Beelden uit de app en alle functies per onderwerp.", content: featuresPage },
  empty: { label: "Leeg", description: "Je bouwt alles zelf op.", content: page() },
};
export type TemplateId = keyof typeof pageTemplates;

const changelog = page(["PageTitle", { title: "Wat er nieuw is", text: "Elke versie van weFactly, met wat er is bijgekomen en verbeterd." }], "Changelog");

const legal = (title: string, text: string, ...rest: Parameters<typeof page>) => page(["PageTitle", { title, text }], ...rest, "CompanyDetails");
const contactPage = page(
  ["PageTitle", { title: "Contact", text: "Een vraag over weFactly? Stuur een bericht, mail of bel ons." }],
  "ContactForm",
  ["CompanyDetails", { isLarge: true }],
  ["Tip", { title: "Heb je al een account?", text: "Stel je vraag dan in weFactly zelf, bij Hulp. Je kunt er een schermafbeelding bij doen en vindt het antwoord altijd terug." }],
  ["RichText", { body: '<h2>Misschien staat het antwoord er al</h2><p>Kijk in de <a href="/kennisbank">kennisbank</a> of bij de <a href="/veelgestelde-vragen">veelgestelde vragen</a>.</p>' }],
);

/** Waarmee een nieuw artikel en een nieuw blogbericht beginnen. */
export const libraryTemplates = {
  article: page(["RichText", { body: "<p>Schrijf hier je tekst.</p>" }], "Steps"),
  post: page(["RichText", { body: "<p>Schrijf hier je tekst.</p>" }]),
};

/** Gaat omhoog als er een startpagina bij komt of een tekst verandert. Een nieuwe pagina krijgt dat nummer als `since`. */
export const STARTER_VERSION = 5;

/** De pagina's waarmee een nieuwe website begint, nog niet gepubliceerd. */
export const firstPages = [
  { since: 1, slug: "", title: "Homepage", seoTitle: "Onbeperkt factureren voor € [prijs] per jaar | weFactly", seoDescription: "Maak offertes en facturen, laat klanten online betalen en breid uit met modules. Gratis tot [gratis] facturen per maand, daarna € [prijs] per jaar.", content: page("Hero", "Savings", "Features", "ModuleBuilder", "Audience", "Pricing", "Questions", "Closing") },
  { since: 1, slug: "wijzigingen", title: "Wijzigingen", seoTitle: "Wijzigingen per versie | weFactly", seoDescription: "Bekijk wat er per versie nieuw en verbeterd is in weFactly.", content: changelog },
  { since: 2, slug: "prijzen", title: "Prijzen", seoTitle: "Prijzen: gratis of € [prijs] per jaar | weFactly", seoDescription: "Vergelijk Gratis en Basis. Alle functies zitten in elk pakket. Voor € [prijs] per jaar stuur je onbeperkt facturen, exclusief btw.", content: pricesPage },
  { since: 2, slug: "functies", title: "Functies", seoTitle: "Alle functies voor offertes en facturen | weFactly", seoDescription: "Offertes, facturen, online betalen, herinneringen, eigen mailteksten en een dashboard. Bekijk alles wat in weFactly zit, ook gratis.", content: featuresPage },
  { since: 3, slug: ARTICLES_SLUG, title: "Kennisbank", seoTitle: "Kennisbank: uitleg over weFactly", seoDescription: "Leer stap voor stap werken met weFactly: facturen maken, online laten betalen, herinneringen instellen en mailen vanaf je eigen adres.", content: page("KnowledgeIndex") },
  { since: 3, slug: QUESTIONS_SLUG, title: "Veelgestelde vragen", seoTitle: "Veelgestelde vragen over weFactly", seoDescription: "Antwoord op vragen over beginnen, prijzen, facturen, je gegevens en zelf installeren. Doorzoek alle vragen of kies een rubriek.", content: page("QuestionIndex") },
  { since: 3, slug: POSTS_SLUG, title: "Blog", seoTitle: "Blog over factureren en ondernemen | weFactly", seoDescription: "Praktische uitleg voor ondernemers over facturen, betaald krijgen en werken met weFactly.", content: page(["PageTitle", { title: "Blog", text: "Praktische uitleg over factureren en betaald krijgen." }], ["PostIndex", { title: "", count: "all" }]) },
  { since: 4, slug: "cookies", title: "Cookies", seoTitle: "Cookies op de website van weFactly", seoDescription: "Bekijk welke cookies weFactly gebruikt, waarvoor ze zijn en hoe lang ze blijven staan. Je past je keuze hier ook aan.", content: page(["PageTitle", { title: "Cookies", text: "Welke cookies we gebruiken, waarvoor en hoe lang." }], "CookieList") },
  { since: 5, slug: "contact", title: "Contact", seoTitle: "Contact met weFactly", seoDescription: "Stuur weFactly een bericht, mail of bel. Je vindt hier ook ons adres, KVK-nummer, btw-nummer en rekeningnummer.", content: contactPage },
  { since: 5, slug: "voorwaarden", title: "Algemene voorwaarden", seoTitle: "Algemene voorwaarden | weFactly", seoDescription: "De afspraken als je weFactly gebruikt: betalen, verlengen, opzeggen, je gegevens en de verwerkersafspraken.", content: legal("Algemene voorwaarden", "De afspraken tussen jou en ons, zo duidelijk mogelijk opgeschreven.", ["RichText", { surface: "grey", body: termsShort }], ["RichText", { body: termsText }], ["RichText", { anchor: "verwerking", surface: "grey", body: processingText }]) },
  { since: 5, slug: "privacy", title: "Privacyverklaring", seoTitle: "Privacyverklaring | weFactly", seoDescription: "Lees welke gegevens weFactly bewaart, waarom, hoe lang en wie ze ziet. En hoe je ze inziet, wijzigt of laat verwijderen.", content: legal("Privacy", "Welke gegevens we bewaren, waarom, en wat jij daarover te zeggen hebt.", ["RichText", { surface: "grey", body: privacyShort }], ["RichText", { body: privacyText }]) },
  { since: 5, slug: "disclaimer", title: "Disclaimer", seoTitle: "Disclaimer | weFactly", seoDescription: "Wat je wel en niet mag verwachten van de informatie op de website van weFactly.", content: legal("Disclaimer", "Over de informatie op deze website.", ["RichText", { body: disclaimerText }]) },
];
