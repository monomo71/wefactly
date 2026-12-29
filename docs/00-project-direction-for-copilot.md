# WeFactly Projectrichting voor Copilot / AI

Dit document is bedoeld als snelle start voor Copilot of andere AI-assistenten die aan WeFactly werken.

## Kern
WeFactly is Maartens droomproject: een modern facturatie- en administratiesysteem geïnspireerd door WeFact, maar met een eigen betere UX, duidelijke workflow en uitbreidbare architectuur.

Doel: administratie makkelijk, prettig en bijna leuk maken.

## Huidige status
- De app is al behoorlijk ver gebouwd.
- Alles werkt momenteel met mock/mockup data.
- De app voelt snel; snelheid en rust moeten behouden blijven.
- Nog belangrijk te bouwen/uitwerken:
  - Facturen
  - Offertes
  - Dashboard
  - Administratie-menu
- Maarten bouwt voorlopig door in Visual Studio Code op zijn Mac totdat er een product staat.

## Belangrijke technische wijziging
Appwrite is voorlopig geparkeerd.

Niet bouwen alsof SaaS automatisch Appwrite gebruikt. De nieuwe richting is:

- losse/verplaatsbare database;
- waarschijnlijk PostgreSQL als eerste echte database;
- makkelijk kunnen verhuizen naar andere server;
- Appwrite pas later heroverwegen als WeFactly succesvol is.

Zie: `docs/01-database-strategy.md`.

## Productarchitectuur
WeFactly bestaat uit:

1. **Core** — verplichte basisfunctionaliteit.
2. **NIET-Core modules** — optionele betaalde uitbreidingen/marketplace.
3. **SaaS shell** — organisaties, abonnementen, module toggles.
4. **Self-hosted plugin/licensing** — plugins kopen met licentiecode en updates.

## Core modules
- Instellingen
- Klanten
- Producten
- Offertes
- Facturen
- Dashboard
- Administratie-menu
- Login/organisatie/gebruiker-basis

## Marketplace-richting
Extra functionaliteit hoort niet zomaar in Core.

Voor SaaS:
- klant kan modules aan/uit zetten;
- kleine maandelijkse fee per module.

Voor self-hosted:
- plugin los kopen;
- licentienummer;
- 1 jaar gratis updates;
- daarna upgrade/verlengprijs.

Zie: `docs/05-marketplace-plugin-strategy.md`.

## UI-richting
WeFactly gebruikt een strikte Sera / Neo-Brutalist stijl.

Belangrijk:
- alles hoekig: `rounded-none`;
- geen zachte shadows;
- geen overbodige badges;
- Geist font;
- microcopy klein, uppercase, bold, ruime tracking;
- 60% SlideOver voor create/edit/detail;
- vaste sidebar;
- top header met breadcrumb en acties rechtsboven;
- DataTable als universeel overzichtspatroon.

Zie: `docs/06_design/09-strict-ui-blueprint.md`.

## Bouwregels
- Niet opnieuw beginnen zonder expliciete beslissing.
- Eerst bestaande opbouw respecteren en verbeteren.
- Mock data is toegestaan totdat Core flows af zijn.
- Geen Appwrite-code toevoegen.
- Geen marketplacefeature in Core proppen.
- Bij twijfel: documenteer als NIET-Core module.
- Elke fase moet 100% bruikbaar en strak zijn voordat de volgende groot wordt gemaakt.

## Leesvolgorde voor AI/Copilot
1. `docs/00-project-direction-for-copilot.md`
2. `docs/01-database-strategy.md`
3. `docs/02-ui-ux-principles.md`
4. `docs/03-modular-architecture.md`
5. `docs/04-build-order.md`
6. `docs/05-marketplace-plugin-strategy.md`
7. `docs/06_design/09-strict-ui-blueprint.md`
