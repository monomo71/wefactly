# Modulaire Architectuur: Core vs NIET-Core

De architectuur van WeFactly rust op een strikte modulaire opzet. Het doel is dat de basis snel, schoon en stabiel blijft, terwijl WeFactly later kan groeien via betaalde uitbreidingen.

## 1. Core Modules
Core modules zijn verplicht en vormen het hart van WeFactly.

1. **Instellingen** — fundament voor nummering, formatting en app setup.
2. **Klanten** — basis van facturatie.
3. **Producten** — basis voor offerte-/factuurregels.
4. **Offertes** — offerteflow richting factuur.
5. **Facturen** — facturatie, statussen, PDF/generatie en betalingsoverzicht.
6. **Dashboard** — overzicht op basis van echte data uit Core.
7. **Administratie-menu** — administratieve instellingen, bedrijfsgegevens, nummerreeksen, btw/boekhoudkundige basis.
8. **Login & organisatiebasis** — gebruiker, organisatie en rechtenbasis.

Core-regel:

> Core moet extreem clean blijven. Geen marketplacevelden of experimentele uitbreidingen direct door Core formulieren mengen.

## 2. NIET-Core Modules / Marketplace Modules
NIET-Core modules zijn optionele uitbreidingen.

Ze kunnen in twee vormen verkocht worden:

1. **SaaS** — maandelijkse fee per organisatie/module.
2. **Self-hosted** — losse plugin met licentienummer, 1 jaar updates en daarna upgrade/verlengprijs.

Voorbeelden:

- CMR/eCMR module
- Abonnementen/recurring invoices
- Urenregistratie
- Projectadministratie
- Geavanceerde rapportages
- Betaalkoppelingen
- Boekhoudkoppelingen
- AI administratie-assistent
- Klantportaal

## 3. Dynamische UI Injectie
Extra modules mogen Core niet vervuilen.

Daarom worden extra modules bij voorkeur geïnjecteerd als:

- extra tab in een 60% SlideOver detail/edit view;
- extra sidebar item wanneer module actief is;
- dashboard widget wanneer module actief is;
- instellingen-sectie wanneer module actief is.

Voorbeeld:

```text
Product detail drawer
  - Gegevens       (Core)
  - Prijzen        (Core)
  - Abonnement     (NIET-Core plugin)
```

## 4. Module Registry
WeFactly krijgt conceptueel een module registry.

Een module beschrijft minimaal:

```typescript
export interface WefactlyModule {
  key: string;
  name: string;
  type: "core" | "addon";
  routes?: unknown[];
  sidebarItems?: unknown[];
  dashboardWidgets?: unknown[];
  detailTabs?: unknown[];
  settingsSections?: unknown[];
}
```

In de huidige fase hoeft dit nog niet volledig technisch af te zijn, maar nieuwe features moeten wel volgens dit denkmodel worden geplaatst.

## 5. Conclusie
- Basisfunctionaliteit hoort in Core.
- Uitbreidingen horen in NIET-Core modules.
- NIET-Core modules worden via marketplace/licentie/billing geactiveerd.
- UI-uitbreidingen lopen via duidelijke extension points.
- Bij twijfel: niet in Core bouwen, maar documenteren als mogelijke marketplace-module.

Zie ook: `docs/05-marketplace-plugin-strategy.md`.
