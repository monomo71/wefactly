import type { BlockProps, BlockType } from "@/components/site/blocks";

import type { SiteContent } from "./shared";

/** Waarmee een nieuw blok, een nieuwe pagina en een nieuwe website beginnen. [prijs], [gratis] en [jaar] vult de website zelf in. */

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
  Changelog: {},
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
      { title: "Product", links: [{ label: "Functies", href: "/#functies" }, { label: "Modules", href: "/#modules" }, { label: "Prijzen", href: "/#prijzen" }, { label: "Wijzigingen", href: "/wijzigingen" }] },
      { title: "Hulp", links: [{ label: "Kennisbank", href: "/kennisbank" }, { label: "Veelgestelde vragen", href: "/veelgestelde-vragen" }, { label: "Contact", href: "/contact" }] },
      { title: "weFactly", links: [{ label: "Blog", href: "/blog" }, { label: "Broncode op GitHub", href: "https://github.com/monomo71/wefactly" }, { label: "Inloggen", href: "/inloggen" }] },
    ],
    bottom: "© [jaar] weFactly. Prijzen exclusief btw.",
    bottomLinks: [{ label: "Voorwaarden", href: "/voorwaarden" }, { label: "Privacy", href: "/privacy" }, { label: "Cookies", href: "/cookies" }],
  },
};

const page = (...types: BlockType[]): SiteContent => ({
  version: 1,
  root: { props: {} },
  content: types.map((type, index) => ({ type, props: { ...structuredClone(blockDefaults[type]), id: `${type}-${index + 1}` } })),
});

export const frameTemplate = page("SiteHeader", "SiteFooter");

export const pageTemplates = {
  text: { label: "Gewone pagina", description: "Een titel en vrije tekst. Goed voor voorwaarden of contact.", content: page("PageTitle", "RichText") },
  landing: { label: "Landingspagina", description: "Kop met beeld, functies, prijzen, vragen en een laatste oproep.", content: page("Hero", "Features", "Pricing", "Questions", "Closing") },
  empty: { label: "Leeg", description: "Je bouwt alles zelf op.", content: page() },
};
export type TemplateId = keyof typeof pageTemplates;

const changelog = page("PageTitle", "Changelog");
Object.assign(changelog.content[0].props, { title: "Wat er nieuw is", text: "Elke versie van weFactly, met wat er is bijgekomen en verbeterd." });

/** De pagina's waarmee een nieuwe website begint, nog niet gepubliceerd. */
export const firstPages = [
  { slug: "", title: "Homepage", seoTitle: "Onbeperkt factureren voor € [prijs] per jaar | weFactly", seoDescription: "Maak offertes en facturen, laat klanten online betalen en breid uit met modules. Gratis tot [gratis] facturen per maand, daarna € [prijs] per jaar.", content: page("Hero", "Savings", "Features", "ModuleBuilder", "Audience", "Pricing", "Questions", "Closing") },
  { slug: "wijzigingen", title: "Wijzigingen", seoTitle: "Wijzigingen per versie | weFactly", seoDescription: "Bekijk wat er per versie nieuw en verbeterd is in weFactly.", content: changelog },
];
