# Website en CMS (stap 10)

De openbare website van weFactly. Hij moet verkopen en is volledig zelf aan te passen in Beheer. Bij een eigen installatie staat hij standaard uit.

## Boodschap

1. Onbeperkt factureren voor € 12 per jaar. Bij anderen betaal je dat vaak per maand.
2. De basis is al compleet, voor kleine en grote bedrijven.
3. Je breidt zelf uit met modules. Wat je niet nodig hebt, betaal je niet.

Alleen beloven wat de app echt kan. Modules die er nog niet zijn, staan er als gepland. Geen verzonnen klanten, cijfers of beoordelingen.

## Vormgeving

- Zelfde basis als de app: Playfair Display voor koppen, Geist voor tekst, rechte hoeken, zwart en wit.
- De vier papierbanen uit het logo zijn het beeldmerk van de site. Kleur komt alleen uit het logopakket.
- Grote beelden tonen de app zelf, geen stockfoto's.
- Beweging heeft een doel en speelt één keer. Wie op zijn computer minder beweging heeft gekozen, ziet meteen het eindbeeld.
- De homepage is één lange pagina. Wijzigingen, veelgestelde vragen, kennisbank en blog krijgen elk een eigen pagina.
- Geen vergelijking met andere pakketten bij naam. Vergelijkingstabellen gaan alleen over onze eigen pakketten.
- Blokken staan in `src/components/site`. Alle maten en bewegingen staan in `site.css`.

## Techniek

- **Editor:** Puck (`@puckeditor/core`, MIT, werkt met React 19). Bezoekers mogen de editor niet meeladen; dat meten we. Puck is nog geen 1.0, dus de versie staat vast en de opgeslagen gegevens krijgen een eigen versienummer.
- **Rechten:** de beperkingen in Puck gelden alleen op het scherm. De server controleert elke opgeslagen pagina zelf.
- **Opslag:** elke pagina heeft een concept en een gepubliceerde versie (`src/db/schema/website.ts`). De laatste 30 versies blijven bewaard. Bezoekers krijgen alleen de gepubliceerde versie.
- **Vaste woorden:** `[prijs]`, `[gratis]` en `[jaar]` in een tekst worden vanzelf ingevuld.
- **Startpagina's:** staan in `src/lib/website/defaults.ts`. Komt er een bij of verandert een tekst, verhoog dan `STARTER_VERSION`. Wat de beheerder al heeft bewerkt, gepubliceerd of verwijderd, blijft zoals het is.
- **Kennisbank en blog:** artikelen en berichten zijn pagina's met een eigen soort (`kind`) in dezelfde tabel, dus met dezelfde editor, concepten en versies. Ze zijn pas te zien als het overzicht (`/kennisbank` of `/blog`) online staat. De eerste teksten staan in `src/lib/website/starters.ts`.
- **Zoeken:** met de Nederlandse woordherkenning van PostgreSQL, in artikelen en vragen (`src/lib/website/library.ts`).
- **Hielp dit?** We tellen alleen ja en nee en bewaren niets over de bezoeker.
- **Feiten in de blog:** regels en bedragen over facturen en incasso komen van Ondernemersplein en Rijksoverheid, gecontroleerd op 30 december 2026. Controleer ze elk jaar in januari.
- **Adressen:** een pagina kan geen adres krijgen dat de app zelf gebruikt. Komt er een map bij in `src/app`, zet die dan ook in `appSlugs` in `src/lib/website/shared.ts`.
- **Automatische blokken:** prijzen uit Pakketten, versies uit `CHANGELOG.md`, modules, vergelijkingstabellen, vragen en kennisbank. Ze lezen op de server en zijn altijd actueel.
- **Talen:** eerst alles in het Nederlands. Daarna in één keer de website en de app. Pagina's hebben al een taal en een koppeling tussen vertalingen. Het worden Nederlands, Engels, Duits, Frans en Spaans, elk met een eigen adres (`/en/...`). Elke taal verwijst naar alle andere (hreflang) en naar een standaardtaal. Een taal komt pas online als de vertaling is nagekeken.
- **Google:** snelle pagina's die compleet van de server komen, eigen titel en omschrijving, sitemap, structured data waar Google die gebruikt. Google toont sinds mei 2026 geen uitklapvragen meer in de zoekresultaten, dus daar bouwen we niets speciaals voor.
- **AI-zoekmachines:** Google zegt zelf dat aparte AI-bestanden niet nodig zijn. Wat wel helpt: duidelijke antwoorden bovenaan, feiten met datum, en vergelijkingen met bron. OAI-SearchBot en PerplexityBot krijgen toegang, zodat ChatGPT en Perplexity de site kunnen tonen. Of GPTBot mag trainen op de teksten is een aparte keuze in Beheer.
- **Vindbaarheid:** `robots.ts` en `sitemap.ts` lezen uit de database. Staat de website uit, dan mogen zoekmachines niets ophalen. Schermen van de app krijgen `noindex` via `next.config.ts`, behalve inloggen en registreren.
- **Ander adres:** verandert een adres, dan gaan de links in alle teksten mee en stuurt het oude adres door (`src/lib/website/addresses.ts`).
- **Deelafbeelding:** eigen afbeelding, anders de omslag, anders een getekende met de titel (`src/lib/website/share-image.tsx`). Altijd een JPG van 1200 bij 630.
- **AI-robots:** de namen in `robots.ts` komen van de makers zelf, gecontroleerd op 30 december 2026.
- **Nieuwsbrief:** niemand krijgt hem zonder zelf ja te zeggen, ook een klant niet. Op de website bevestig je via een link in de mail, een klant met een bevestigd adres zet hem aan bij Instellingen. Elke stap is bewaard met datum, plek en tekst (`src/lib/newsletter.ts`).
- **Opmaak van de nieuwsbrief:** eigen blokken in `src/components/newsletter`, met tabellen en vaste kleuren omdat Outlook en Gmail weinig anders begrijpen. De editor en de mail gebruiken dezelfde code. Playfair en Geist werken niet in mail; Georgia en Arial nemen het over. Afbeeldingen gaan als JPG, want Outlook kent geen WebP.
- **Afmelden:** elke nieuwsbrief krijgt in stap 11 een link naar `/nieuwsbrief/afmelden/<token>` en de kopregels `List-Unsubscribe` (naar `/api/nieuwsbrief/afmelden/<token>`) en `List-Unsubscribe-Post`. Beide adressen werken al.
- **Bewaren:** een aanmelding zonder bevestiging verdwijnt na 7 dagen, bewijs van een afmelding na 5 jaar.
- **Cookies:** diensten staan in `src/lib/website/cookies.ts`. Zonder ingevulde dienst is er geen melding. Komt er een dienst bij, dan krijgt iedereen de vraag opnieuw. Naar de app gaan is altijd een nieuwe pagina, zodat een dienst nooit meekijkt met klanten en facturen.
- **Rem op formulieren:** `src/lib/rate-limit.ts` telt per bezoeker en in totaal, in het geheugen.
- **Bron van de regels:** ACM (toestemming, afmelden, bewijs tot 5 jaar) en Ondernemersplein (cookies), gelezen op 30 december 2026. Niet te lezen waren de Autoriteit Persoonsgegevens en de wettekst zelf. Laat dit nakijken als de juridische teksten worden gecontroleerd.

## Stappen

1. Ontwerp van de homepage (klaar).
2. Puck in Beheer: pagina's maken, slepen, teksten en afbeeldingen aanpassen, concept, voorbeeld, publiceren en een vorige versie terugzetten. Ook landingspagina's, menu en onderkant (klaar).
3. Prijzen, functies, vergelijkingstabellen en wijzigingen als automatische blokken, met hun pagina's (klaar).
4. Kennisbank, veelgestelde vragen en blog: rubrieken, zoeken, en aangeven of een antwoord hielp (klaar).
5. Vindbaarheid en deelafbeeldingen (klaar). De talen volgen als alles in het Nederlands af is.
6. Nieuwsbrief met aan- en afmelden, instelling voor klanten, en de cookiemelding (klaar).
7. Nieuwsbrieven opmaken met dezelfde editor (proef). De bestaande mailteksten blijven zoals ze zijn. Versturen aan iedereen hoort bij stap 11, mailings.

De app zelf vertalen gebeurt tegelijk met de website, in één keer.
