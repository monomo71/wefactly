# WeFactly Marketplace & Plugin Strategie

## 1. Doel
WeFactly moet een sterke, stabiele Core hebben en daarna uitbreidbaar worden met betaalde **NIET-Core modules**.

Er zijn twee manieren om weFactly te gebruiken:

1. **SaaS marketplace** — klanten zetten modules aan/uit en betalen een kleine maandelijkse fee.
2. **Zelf installeren** — alles is open source: alle modules, zonder limiet en zonder licentiecode.

Dit document is belangrijk omdat dit concept eerder in Maartens prompt zat, maar die prompt niet meer teruggevonden is.

## 2. Core versus NIET-Core

### Core
Core is alles wat elke WeFactly-installatie nodig heeft om als facturatie-/administratiesysteem te werken.

Core modules:

1. Instellingen
2. Klanten
3. Producten
4. Offertes
5. Facturen
6. Dashboard
7. Administratie-menu
8. Login/gebruiker/organisatie-basis

Core-regel:

> Core moet schoon, snel, stabiel en overzichtelijk blijven. Geen betaalde extra velden of experimentele features direct in Core proppen.

### NIET-Core / Extra modules
NIET-Core modules zijn uitbreidingen die waarde toevoegen, maar niet nodig zijn voor elke gebruiker.

Voorbeelden voor later:

- Abonnementen/recurring invoices
- CMR-formulieren / eCMR
- Urenregistratie
- Projectadministratie
- Voorraad of eenvoudige ordermodule
- Online betalen via Stripe (betaalde module; Mollie zit in de basis)
- Boekhoudkoppelingen
- AI-assistent voor administratie
- Geavanceerde rapportages
- Klantportaal
- Eigen huisstijl voor offertes en facturen: briefpapier uploaden, onderdelen aan- en uitzetten, lettertype, kleuren en precieze maat van het logo. De basis heeft alleen klein, middel en groot.
- Automatische herinneringen

## 3. SaaS marketplace-model
In de SaaS-editie kan een organisatie modules aan- of uitzetten.

Voor SaaS geldt:

- Modules zichtbaar in een marketplace/admin menu.
- Per organisatie kan een module `enabled` of `disabled` zijn.
- Per module kan een maandelijkse prijs gelden.
- Modulekosten komen bovenop het basisabonnement.
- UI toont alleen modules die beschikbaar en ingeschakeld zijn.

Concepttabellen:

```text
modules
- id
- key
- name
- description
- category
- type: core | addon
- monthly_price
- is_public
- status

organization_modules
- id
- organization_id
- module_id
- enabled
- trial_ends_at
- billing_status
- enabled_at
- disabled_at
```

## 4. Zelf installeren
Besloten op 30 december 2026: er komen geen licentiecodes. In open code kan iedereen zo'n controle weghalen, en dat mag ook.

- Wie weFactly zelf installeert, kan elke module gratis aanzetten.
- Klanten van de gehoste versie betalen voor het gemak: hosting, updates, back-ups en hulp.
- Limieten en betalen gelden dus alleen in de gehoste versie en moeten uit te zetten zijn.

## 5. Technische scheiding
Core en plugins moeten technisch gescheiden blijven.

Richting:

```text
Core app
  ├─ Core modules
  ├─ Module registry
  ├─ Extension points
  └─ Plugin loader / feature flags

Plugins
  ├─ UI tabs/routes
  ├─ extra data/repositories
  ├─ permissions
  └─ billing metadata
```

Plugins mogen Core niet breken. Extra modules injecteren functionaliteit via duidelijke extension points.

Voorbeeld extension points:

- Sidebar/menu item
- Dashboard widget
- Klant detail tab
- Product detail tab
- Factuur detail tab
- Instellingen sectie
- Administratie-menu item

## 6. UI-regel voor plugins
Extra modules mogen de Core UI niet vervuilen.

Daarom:

- Extra modulefunctionaliteit komt bij voorkeur als aparte tab in bestaande 60% SlideOver views.
- Nieuwe modulepagina’s mogen alleen via marketplace/sidebar zichtbaar worden als module actief is.
- Geen extra velden in Core formulieren zonder duidelijke tab/sectie.

Voorbeeld:

```text
Product detail drawer
  - Tab: Gegevens       (Core)
  - Tab: Prijzen        (Core of later)
  - Tab: Abonnement     (NIET-Core plugin)
```

## 7. Buildvolgorde marketplace
Niet direct alles bouwen.

Fase 1 — Nu:
- Core afmaken met mock data.
- Facturen, Offertes, Dashboard en Administratie-menu bouwen.
- Moduleconcept in docs vastleggen.

Fase 2 — Voor echte database:
- `modules` en `organization_modules` alvast in datamodel meenemen.
- Simpele feature flags/module registry ontwerpen.

Fase 3 — SaaS:
- Marketplace admin scherm.
- Module aan/uit per organisatie.
- Billing/subscription koppeling.

## 8. Belangrijk voor Copilot/AI
Bij nieuwe WeFactly functionaliteit altijd eerst bepalen:

1. Is dit Core?
2. Is dit NIET-Core/Marketplace?
3. Hoort dit in een bestaande module als tab?
4. Heeft dit gevolgen voor pakketten of betalen?
5. Mag dit zichtbaar zijn zonder actieve module?

Twijfel? Dan niet in Core bouwen. Eerst documenteren als mogelijke NIET-Core module.
