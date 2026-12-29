# Build Order WeFactly

> "100% tevredenheid — geen half werk, geen sprongen zonder basis."

We realiseren WeFactly via een strikte en gefaseerde logica. Layout, consistentie, UX en Core-stabiliteit zijn belangrijker dan snel veel losse features toevoegen.

## Huidige uitgangspunten
- De app is al behoorlijk ver gebouwd.
- Alles werkt nu nog met mock/mockup data.
- Het systeem voelt snel; die snelheid moet behouden blijven.
- Maarten bouwt voorlopig door in Visual Studio Code op zijn Mac totdat er een product staat.
- Appwrite is voorlopig geparkeerd.
- Eerst Core afmaken; daarna echte database; daarna SaaS/marketplace/licensing.

## 1. App Shell / Foundation Layout
- Vaste sidebar.
- Top header met breadcrumbs en primaire acties rechtsboven.
- 60% SlideOver drawers met blur/overlay voor create/edit/detail.
- Universele DataTable.
- Strict UI blueprint toepassen: hoekig, `rounded-none`, Geist, Sera/Neo-Brutalist.

Pas als layout en framewerk pixel-perfect zijn, worden Core entiteiten verder afgemaakt.

## 2. Instellingen / Administratieve basis
Doel: vooraf bepalen hoe alle entiteiten eruitzien en genummerd worden.

- Bedrijfsgegevens.
- Nummerreeksen/prefix/suffix voor klanten, producten, offertes en facturen.
- Btw-/administratieve basisinstellingen.
- Taal/valuta/datumformat indien nodig.

## 3. Klanten — Core Blueprint
Doel: UI-blauwdruk bouwen die dicteert hoe entiteiten in de app werken.

- Klantenoverzicht in DataTable.
- Nieuwe klant via 60% SlideOver.
- Bewerken/detail via dezelfde UI-logica.
- Validatie, save-loader, lege states en acties.

## 4. Producten
Voortbouwen op de klanten-blauwdruk.

- Productenoverzicht.
- Product create/edit/detail via SlideOver.
- Productdata geschikt maken voor offerte- en factuurregels.

## 5. Offertes
Nog te bouwen/uitwerken.

- Offerte-overzicht.
- Offerte detail/create/edit.
- Offertregels met klant + producten.
- Statussen zoals concept/verzonden/geaccepteerd/verlopen.
- Later: offerte naar factuur.

## 6. Facturen
Nog te bouwen/uitwerken.

- Factuuroverzicht.
- Factuur detail/create/edit.
- Factuurregels met klant + producten.
- Nummering vanuit instellingen.
- Statussen zoals concept/verzonden/betaald/verlopen.
- Later: PDF, verzending, betaalstatussen.

## 7. Dashboard
Dashboard pas zinvol maken als er echte Core datasets/flows bestaan.

- Omzetoverzicht.
- Openstaande facturen.
- Recente klanten/facturen/offertes.
- KPI tegels.
- Geen fake dashboard als Core data nog ontbreekt.

## 8. Administratie-menu
Nog te bouwen/uitwerken.

Doel: centrale plek voor administratieve instellingen en beheer.

Mogelijke onderdelen:

- Bedrijfsgegevens.
- Nummerreeksen.
- Btw-instellingen.
- Templates/documentinstellingen.
- Gebruikers/organisatie-instellingen.
- Later: marketplace/modules/licenties.

## 9. Echte database
Pas na Core mock-flow stabilisatie.

- PostgreSQL kiezen als eerste echte database.
- Appwrite blijft geparkeerd.
- Schema ontwerpen op basis van gestabiliseerde domeinmodellen.
- Multi-tenancy via `organization_id`.
- Repositories stapsgewijs van mock naar database-backed.

## 10. SaaS, marketplace en licensing
Niet te vroeg bouwen, maar wel vanaf nu in architectuur meenemen.

- SaaS module toggles.
- Marketplace admin scherm.
- Maandelijkse fee per NIET-Core module.
- Self-hosted pluginverkoop met licentiecode.
- 1 jaar updates inbegrepen, daarna upgrade/verlengprijs.

Zie: `docs/05-marketplace-plugin-strategy.md`.

## Belangrijke bouwregel voor Copilot/AI
Bij elke nieuwe feature eerst beantwoorden:

1. Hoort dit bij Core?
2. Is dit NIET-Core/Marketplace?
3. Bestaat de basisflow al 100%?
4. Past het binnen de Strict UI Blueprint?
5. Maakt dit de app sneller en duidelijker, of juist rommeliger?

Als het antwoord onzeker is: niet zomaar bouwen; eerst documenteren.
