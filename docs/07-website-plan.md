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
- Blokken staan in `src/components/site`. Alle maten en bewegingen staan in `site.css`.

## Techniek

- **Editor:** Puck (`@puckeditor/core`, MIT, werkt met React 19). Bezoekers mogen de editor niet meeladen; dat meten we. Puck is nog geen 1.0, dus de versie staat vast en de opgeslagen gegevens krijgen een eigen versienummer.
- **Rechten:** de beperkingen in Puck gelden alleen op het scherm. De server controleert elke opgeslagen pagina zelf.
- **Automatische blokken:** prijzen uit Pakketten, versies uit `CHANGELOG.md`, modules, vergelijkingstabellen, vragen en kennisbank. Ze lezen op de server en zijn altijd actueel.
- **Talen:** Nederlands, Engels, Duits, Frans en Spaans, elk met een eigen adres (`/en/...`). Elke taal verwijst naar alle andere (hreflang) en naar een standaardtaal. Een taal komt pas online als de vertaling is nagekeken.
- **Google:** snelle pagina's die compleet van de server komen, eigen titel en omschrijving, sitemap, structured data waar Google die gebruikt. Google toont sinds mei 2026 geen uitklapvragen meer in de zoekresultaten, dus daar bouwen we niets speciaals voor.
- **AI-zoekmachines:** Google zegt zelf dat aparte AI-bestanden niet nodig zijn. Wat wel helpt: duidelijke antwoorden bovenaan, feiten met datum, en vergelijkingen met bron. OAI-SearchBot en PerplexityBot krijgen toegang, zodat ChatGPT en Perplexity de site kunnen tonen. Of GPTBot mag trainen op de teksten is een aparte keuze in Beheer.
- **Nieuwsbrief:** aanmelden met bevestiging per mail, met datum en tekst van de toestemming als bewijs. Afmelden met één klik, ook via de knop in het mailprogramma (List-Unsubscribe). Klanten zetten het aan of uit bij Instellingen.
- **Cookies:** weigeren is even makkelijk als accepteren en niets staat vooraf aan. Er laadt niets van anderen voordat iemand kiest.
- Nog te controleren bij de ACM en de Autoriteit Persoonsgegevens: de precieze regels voor mail aan bestaande klanten en voor statistieken zonder toestemming. Hun pagina's waren niet automatisch te lezen.

## Stappen

1. Ontwerp van de homepage (staat op `/website`, alleen voor de beheerder).
2. Puck in Beheer: pagina's maken, slepen, teksten en afbeeldingen aanpassen, concept, voorbeeld, publiceren en een vorige versie terugzetten. Ook landingspagina's, menu en onderkant.
3. Prijzen, functies, vergelijkingstabellen en wijzigingen als automatische blokken, met hun pagina's.
4. Kennisbank en veelgestelde vragen: rubrieken, zoeken, en aangeven of een antwoord hielp.
5. Talen, vindbaarheid en deelafbeeldingen.
6. Nieuwsbrief met aan- en afmelden, instelling voor klanten, en de cookiemelding.
7. Mailteksten opmaken met dezelfde editor. Dit loopt door in stap 11, mailings. Puck heeft geen kant-en-klare oplossing voor mail, dus dat proberen we eerst klein uit.

De app zelf vertalen is een aparte stap, los van de website.
