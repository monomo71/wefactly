# WeFactly Marketplace & Plugin Strategie

## 1. Doel
WeFactly moet een sterke, stabiele Core hebben en daarna uitbreidbaar worden met betaalde **NIET-Core modules**.

Deze strategie geldt voor twee verkoopvormen:

1. **SaaS marketplace** — klanten zetten modules aan/uit en betalen een kleine maandelijkse fee.
2. **Self-hosted plugins** — gebruikers kopen losse plugins met licentiecode, inclusief 1 jaar updates; daarna betalen ze een upgrade/verlengprijs.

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
- Mollie/Stripe betaalmodules
- Boekhoudkoppelingen
- AI-assistent voor administratie
- Geavanceerde rapportages
- Klantportaal
- Document templates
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

## 4. Self-hosted pluginmodel
Voor self-hosted gebruikers worden NIET-Core modules los verkocht als plugins.

Model:

- Gebruiker koopt plugin.
- Gebruiker ontvangt licentienummer/license key.
- Licentie geeft recht op gebruik van plugin.
- Inclusief 1 jaar gratis updates.
- Na 1 jaar blijft plugin werken, maar updates vereisen verlenging/upgradeprijs.

Concepttabellen of externe licentieserver:

```text
plugin_licenses
- id
- license_key
- plugin_key
- customer_email
- instance_id
- domain
- status
- purchased_at
- updates_until
- activations_limit

plugin_license_activations
- id
- license_id
- instance_id
- domain
- activated_at
- last_check_at
```

## 5. Licentieprincipes
Licensing mag gebruikers niet onnodig frustreren, maar moet verkoop beschermen.

Gewenst gedrag:

- Online activatie via licentieserver.
- Instance ID voor self-hosted installatie.
- Grace period als licentieserver tijdelijk niet bereikbaar is.
- Plugin blijft werken na verlopen updateperiode, maar krijgt geen nieuwe updates.
- Admin toont duidelijk: actief, updates geldig tot, verlengen.

## 6. Technische scheiding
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
  └─ billing/licensing metadata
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

## 7. UI-regel voor plugins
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

## 8. Buildvolgorde marketplace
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

Fase 4 — Self-hosted verkoop:
- Licentieserver.
- Plugin downloads/updates.
- License key activatie.
- Update entitlement/verlengingen.

## 9. Belangrijk voor Copilot/AI
Bij nieuwe WeFactly functionaliteit altijd eerst bepalen:

1. Is dit Core?
2. Is dit NIET-Core/Marketplace?
3. Hoort dit in een bestaande module als tab?
4. Heeft dit billing/licentie-impact?
5. Mag dit zichtbaar zijn zonder actieve module?

Twijfel? Dan niet in Core bouwen. Eerst documenteren als mogelijke NIET-Core module.
