/** Vaste redenen om uit te kiezen. De tekst is daarna nog aan te passen; het bedrijf leest wat er dan staat. */

export type Reason = { title: string; text: string };

export const reasons = {
  paused: [
    { title: "Betaling niet gelukt", text: "De laatste betaling voor weFactly is niet gelukt. Betaal het openstaande bedrag, dan zetten we je bedrijf weer open." },
    { title: "Rekening staat nog open", text: "Er staat nog een rekening voor weFactly open, ook na onze herinneringen. Zodra die is betaald, zetten we je bedrijf weer open." },
    { title: "Bedrijfsgegevens ontbreken", text: "We missen gegevens van je bedrijf of ze kloppen niet. Stuur ons je juiste bedrijfsnaam, adres en KVK-nummer, dan zetten we je bedrijf weer open." },
    { title: "Ongewoon gebruik", text: "We zien ongewoon gebruik van je account en controleren dat eerst. Neem contact met ons op, dan kijken we er samen naar." },
    { title: "Op eigen verzoek", text: "Je hebt ons gevraagd je bedrijf tijdelijk stil te zetten. Laat het ons weten als je weer verder wilt." },
  ],
  blocked: [
    { title: "Betaling blijft uit", text: "Je rekening voor weFactly is ook na herinneringen niet betaald. Neem contact met ons op om dit op te lossen, dan zetten we je bedrijf weer open." },
    { title: "Ongewenste mails (spam)", text: "Via je account zijn berichten verstuurd aan mensen die daar niet om vroegen. Neem contact met ons op om dit uit te leggen." },
    { title: "Vermoeden van fraude", text: "We hebben aanwijzingen dat er via je account onjuiste of misleidende facturen zijn verstuurd. Neem contact met ons op om dit uit te leggen." },
    { title: "Account mogelijk gehackt", text: "Mogelijk heeft iemand anders toegang tot je account. We hebben je bedrijf geblokkeerd om je gegevens te beschermen. Neem contact met ons op om weer veilig verder te gaan." },
  ],
  deletion: [
    { title: "Op eigen verzoek", text: "Je hebt ons gevraagd je bedrijf uit weFactly te verwijderen." },
    { title: "Betaling blijft uit", text: "Je rekening voor weFactly is ook na herinneringen niet betaald. Wil je toch verder met weFactly? Neem dan vóór de einddatum contact met ons op." },
    { title: "Lang niet gebruikt", text: "Je bedrijf is lange tijd niet gebruikt in weFactly. Wil je het houden? Laat het ons dan vóór de einddatum weten." },
    { title: "Misbruik", text: "weFactly is via je account gebruikt op een manier die niet is toegestaan. Daarom stoppen we met je account." },
  ],
  visit: [
    { title: "Vraag van het bedrijf", text: "Je hebt ons een vraag gesteld. We kijken mee om je te helpen." },
    { title: "Probleem oplossen", text: "We kijken mee om een probleem op te lossen dat je bij ons hebt gemeld." },
    { title: "Controle van de instellingen", text: "We controleren of alles in weFactly goed voor je is ingesteld." },
  ],
  download: [
    { title: "Op verzoek van het bedrijf", text: "Je hebt ons gevraagd om een kopie van je administratie." },
    { title: "Hulp bij een probleem", text: "We hebben de gegevens nodig om een probleem op te lossen dat je bij ons hebt gemeld." },
    { title: "Wettelijke verplichting", text: "We zijn wettelijk verplicht deze gegevens te verstrekken." },
  ],
} satisfies Record<string, Reason[]>;
