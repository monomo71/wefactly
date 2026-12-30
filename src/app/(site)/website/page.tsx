import type { Metadata } from "next";

import { Audience } from "@/components/site/audience";
import { Closing, SiteFooter } from "@/components/site/closing";
import { Features } from "@/components/site/features";
import { Hero } from "@/components/site/hero";
import { ModuleBuilder } from "@/components/site/module-builder";
import { Pricing } from "@/components/site/pricing";
import { Questions } from "@/components/site/questions";
import { Savings } from "@/components/site/savings";
import { SiteHeader } from "@/components/site/site-header";
import { addonModules } from "@/lib/modules";
import { getPlanSettings, listPlans } from "@/lib/plans";
import { requirePlatformAdmin } from "@/lib/session";

import "@/components/site/site.css";

export const metadata: Metadata = { title: "Ontwerp website", robots: { index: false } };

const links = [
  { label: "Functies", href: "#functies" },
  { label: "Modules", href: "#modules" },
  { label: "Prijzen", href: "#prijzen" },
  { label: "Vragen", href: "#vragen" },
];

/** Ontwerp van de homepage, alleen voor de beheerder. De teksten komen straks uit de editor. */
export default async function WebsiteDesignPage() {
  await requirePlatformAdmin();
  const [plans, settings] = await Promise.all([listPlans(), getPlanSettings()]);
  // Bundels hebben hun eigen uitleg nodig en komen op de prijzenpagina.
  const shown = plans.filter((plan) => plan.isPublic && (plan.kind === "free" || plan.kind === "basic"));
  const yearPrice = Math.round((plans.find((plan) => plan.kind === "basic")?.yearPrice ?? 0) / 100);
  return (
    <div className="site">
      <SiteHeader links={links} />
      <main>
        <Hero
          title={`Onbeperkt factureren. € ${yearPrice} per jaar.`}
          text="Maak offertes en facturen, laat je klanten online betalen en zie hoe je bedrijf ervoor staat. Heb je meer nodig? Dan zet je een module aan."
          action={{ label: "Begin gratis", href: "/registreren" }}
          secondAction={{ label: "Bekijk de prijzen", href: "#prijzen" }}
          note="Gratis tot 5 facturen per maand. Je hebt geen betaalgegevens nodig."
        />
        <Savings title={`€ ${yearPrice}. Per jaar, niet per maand.`} text="Bij veel programma's betaal je dit bedrag elke maand, en kost meer facturen sturen meer geld. Bij ons stuur je er zoveel als je wilt." yearPrice={yearPrice} />
        <Features
          title="De basis is al compleet"
          text="Geen uitgeklede startversie. Dit zit er vanaf de eerste dag in, voor iedereen."
          items={[
            { title: "Van offerte naar factuur met één klik", text: "Is je klant akkoord? Dan maak je er meteen een factuur van. De regels, prijzen en btw staan er al in.", picture: "quote", band: "orange", isWide: true },
            { title: "Je klant betaalt meteen", text: "Een betaalknop en QR-code in de mail, via je eigen Mollie-account. De factuur springt vanzelf op betaald.", picture: "pay", band: "pink" },
            { title: "Herinneren gaat vanzelf", text: "Jij kiest na hoeveel dagen en met welke tekst. weFactly verstuurt ze en stopt zodra er is betaald.", picture: "reminders", band: "purple" },
            { title: "Je ziet hoe het gaat", text: "Je omzet, je beste producten en wie nog moet betalen. In een indeling die je zelf kiest.", picture: "revenue", band: "blue", isWide: true },
          ]}
          more={[
            { name: "Je eigen mailadres", text: "Verstuur facturen vanaf je eigen adres, via Gmail, Microsoft 365 of je eigen mailserver." },
            { name: "Klanten en contactpersonen", text: "Meerdere contactpersonen per klant, met notities en eigen klantgroepen." },
            { name: "Producten", text: "Vaste prijzen, eenheden en afbeeldingen, in- en exclusief btw." },
            { name: "Creditfacturen", text: "Een fout herstel je netjes, met doorlopende nummers." },
            { name: "Meerdere gebruikers", text: "Nodig collega's uit en bepaal wat ze mogen." },
            { name: "Je gegevens blijven van jou", text: "Download je hele administratie wanneer je wilt: Excel, CSV en alle pdf's." },
          ]}
        />
        <ModuleBuilder
          title="Bouw je eigen weFactly"
          text="Je betaalt nooit voor functies die je niet gebruikt. Zet aan wat je nodig hebt en weer uit als het niet meer hoeft. Probeer het hier."
          note="Deze modules staan op de planning en zijn nog niet te koop."
          modules={addonModules.map(({ key, name, description }) => ({ key, name, description }))}
        />
        <Audience
          title="Klein begonnen of al groot"
          items={[
            { title: "Je werkt voor jezelf", text: "Binnen een paar minuten staat je eerste factuur klaar. Je hoeft niets van boekhouden te weten.", points: ["Gratis beginnen", "Btw en nummers kloppen vanzelf", "Verstuur vanaf je eigen mailadres"] },
            { title: "Je werkt met een team", text: "Het blijft overzichtelijk als het drukker wordt, en de prijs blijft gelijk.", points: ["Onbeperkt facturen en klanten", "Collega's met eigen rechten", "Meerdere bedrijven in één account"] },
          ]}
        />
        <Pricing
          title="Eerlijk, en makkelijk te onthouden"
          text="Begin gratis. Stuur je meer facturen, dan neem je Basis. Daarna is er geen limiet meer."
          plans={shown.map(({ id, name, description, yearPrice: price, invoiceLimit }) => ({ id, name, description, yearPrice: price, invoiceLimit }))}
          surcharges={settings}
        />
        <Questions
          title="Goed om te weten"
          items={[
            { question: "Is het echt onbeperkt?", answer: "Ja. Met Basis stuur je zoveel facturen als je wilt, naar zoveel klanten als je wilt. De prijs verandert daar niet door." },
            { question: "Wat als ik gratis begin en meer facturen nodig heb?", answer: "Dan stap je over op Basis en ga je meteen verder. Alles wat je al had gemaakt, blijft staan. Offertes en concepten kun je altijd blijven maken." },
            { question: "Kan ik weer weg met mijn gegevens?", answer: "Altijd. Je downloadt je hele administratie zelf: een Excel-bestand, losse CSV-bestanden en al je facturen en offertes als pdf." },
            { question: "Wat gebeurt er als ik opzeg?", answer: "Je houdt je pakket tot het einde van de periode die je hebt betaald. Daarna ga je terug naar Gratis en blijven al je gegevens bewaard." },
            { question: "Kan ik weFactly op mijn eigen server zetten?", answer: "Ja. weFactly is open source. Je kunt het gratis zelf installeren, met alle modules en zonder limiet. Je zorgt dan zelf voor de server en de back-ups." },
          ]}
        />
        <Closing title="Je eerste factuur kan vandaag de deur uit" text="Maak een account, vul je bedrijfsgegevens in en verstuur." action={{ label: "Begin gratis", href: "/registreren" }} />
      </main>
      <SiteFooter links={[...links, { label: "Inloggen", href: "/inloggen" }]} />
    </div>
  );
}
