# WeFactly Projectrichting voor Copilot / AI

Dit document is bedoeld als snelle start voor Copilot of andere AI-assistenten die aan WeFactly werken.

## Kern
WeFactly is Maartens droomproject: een modern facturatie- en administratiesysteem geïnspireerd door WeFact, maar met een eigen betere UX, duidelijke workflow en uitbreidbare architectuur.

Doel: administratie makkelijk, prettig en bijna leuk maken.

## Huidige status (v7)
- Op 29-12-2026 is bewust besloten opnieuw te beginnen; `main` is die nieuwe versie.
- Techniek: Next.js, shadcn/ui (stijl Sera, Base UI) en Tailwind.
- PostgreSQL met Drizzle, Better Auth en Docker Compose.
- Elke pagina en actie met bedrijfsdata begint met `requireOrganization()` en filtert op `organization.id`.
- Stap 1 (template), 2 (login, organisaties, beheer), 3 (instellingen en klanten), 4 (producten), 5 (facturen) en 6 (offertes en dashboard) staan er.
- Offertes en facturen delen hun regels (`src/lib/document-lines.ts`, `document-data.ts`) en hun pdf-opmaak (`src/lib/document-pdf.tsx`).
- Een definitieve factuur wijzigt nooit meer, op de betaling na. Bedrijf, klant en logo staan erop vastgelegd in `invoice.parties`.
- Factuurbedragen berekenen gaat altijd via `src/lib/invoice.ts`, de tekst op de pdf staat in `src/lib/invoice-pdf.ts`.
- Prijzen berekenen gaat altijd via `src/lib/price.ts`. Afbeeldingen lezen en schrijven gaat via `src/lib/images.ts`.
- Nummers uitgeven gaat altijd via `takeNextNumber()`, binnen de transactie van het opslaan.

De volgorde staat in `docs/04-build-order.md`. Hoe de template werkt staat in `README.md`.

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
- Geist voor tekst, Playfair Display voor titels;
- microcopy klein, uppercase, bold, ruime tracking;
- 60% SlideOver voor create/edit/detail;
- vaste sidebar;
- top header met breadcrumb en acties rechtsboven;
- DataTable als universeel overzichtspatroon.

Zie: `docs/06_design/09-strict-ui-blueprint.md`.

## Bouwregels
- Niet nog een keer opnieuw beginnen.
- Eerst bestaande opbouw respecteren en verbeteren.
- Elk onderdeel wordt meteen met de echte database gebouwd (vanaf stap 2).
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
