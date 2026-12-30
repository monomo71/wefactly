# weFactly

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="public/logo/logo-donker.svg">
  <img src="public/logo/logo-licht.svg" alt="Logo van weFactly" width="320">
</picture>

Open-source programma voor facturen en administratie, in het Nederlands. Je draait het op je eigen computer of server.

- **Klanten** met meerdere contactpersonen en eigen klantgroepen
- **Producten** met prijs in- en exclusief btw, eenheden en afbeelding
- **Offertes** met pdf, die je met één klik omzet naar een factuur
- **Facturen** met doorlopende nummering, pdf met je logo, betalingen en creditfacturen
- **E-mail** vanaf je eigen adres: eigen mailserver, Gmail of Microsoft 365
- **Online betalen** via je eigen Mollie-account, met een betaalknop en QR-code in de mail
- **Dashboard** met omzetgrafieken, best verkochte producten en verlopen facturen, in je eigen indeling
- **Eigen back-up** van je hele administratie: Excel, CSV en alle pdf's in één bestand
- Meerdere bedrijven en gebruikers, met rollen

weFactly is nog in ontwikkeling. Iedereen die de app kan openen, kan een account maken. Laat een boekhouder een voorbeeldfactuur controleren voordat je echt gaat factureren.

## Installeren

Wil je weFactly op een server zetten die via internet te bereiken is, volg dan [weFactly op een server](docs/09-server.md). Dat gaat met één opdracht en regelt ook de beveiligde verbinding. De stappen hieronder zijn voor je eigen computer.

Je hebt [Node.js](https://nodejs.org) 22 of nieuwer, [Docker](https://www.docker.com) en Git nodig.

1. Haal de code op:

   ```bash
   git clone https://github.com/monomo71/wefactly.git
   cd wefactly
   npm ci
   cp .env.example .env
   ```

2. Vul `.env` in. Maak met `openssl rand -hex 32` twee verschillende geheimen: één voor `POSTGRES_PASSWORD` en één voor `BETTER_AUTH_SECRET`. Zet het databasewachtwoord ook in `DATABASE_URL`, op de plek van `WACHTWOORD`.

3. Start de database en de app:

   ```bash
   npm run db:start      # database starten (Docker)
   npm run db:migrate    # tabellen aanmaken
   npm run build
   npm run start
   ```

4. Open http://localhost:3200 en maak een account. Vul daarna bij Instellingen > Bedrijf je gegevens en logo in.

Jezelf beheerder van de hele installatie maken: registreer eerst in de app en voer dan `npm run beheerder -- jouw@email.nl` uit. De beheeromgeving staat op `/beheer`.

Iedereen logt in met een wachtwoord en een code uit een authenticator-app. Ben je als beheerder je telefoon én je herstelcodes kwijt, voer dan op de server `npm run inloggen:herstel -- jouw@email.nl` uit. Andere gebruikers herstel je in `/beheer`, op de kaart van het bedrijf.

Staat weFactly achter een proxy zoals Caddy of nginx, zet dan `TRUSTED_PROXIES=1` in `.env` en zorg dat weFactly alleen via die proxy te bereiken is. Dan telt de rem op inlogpogingen per bezoeker. Voor bewaking geeft `/api/gezondheid` antwoord 200 als alles werkt en anders 503.

Op een eigen installatie kan elk bedrijf zonder limiet factureren. Wil je weFactly aan anderen aanbieden met pakketten en een limiet, zet die dan aan bij `/beheer/pakketten`. Klanten laten betalen stel je in bij `/beheer/pakketten/betalen`. Daarvoor heb je een Mollie-account nodig waarin iDEAL en SEPA-incasso aanstaan.

### E-mail instellen

E-mail stel je op twee plekken in:

| Waar | Waarvoor |
| --- | --- |
| `/beheer/e-mail` (beheerder van de installatie) | Mail van weFactly zelf: wachtwoord vergeten, e-mailadres bevestigen en uitnodigingen |
| Instellingen > E-mail (elk bedrijf voor zich) | Offertes en facturen, vanaf het eigen adres van dat bedrijf |

- **Eigen mailserver of provider:** vul de SMTP-gegevens in. IMAP is alleen voor ontvangen.
- **Gmail of Google Workspace:** maak een app-wachtwoord. De stappen staan op de pagina.
- **Microsoft 365 of Exchange Online:** de beheerder maakt één keer een app-registratie, zie `/beheer/microsoft`. Daarna verbindt elk bedrijf zijn postvak met één knop.

Wachtwoorden staan versleuteld in de database. De sleutel komt uit `BETTER_AUTH_SECRET`: bewaar die apart van je back-up. Verander je hem, dan moet iedereen zijn mailwachtwoord opnieuw invullen en kan niemand meer inloggen tot je `npm run inloggen:herstel -- --iedereen` uitvoert.

`BETTER_AUTH_URL` moet het adres zijn waarop gebruikers de app openen, want de links in de mails beginnen ermee. Bedrijven mogen geen mailserver in het interne netwerk van de server kiezen. Draai je weFactly alleen voor jezelf en is dat juist nodig, zet dan `MAIL_ALLOW_INTERNAL_HOSTS=true`.

### Automatische herinneringen

weFactly kijkt zelf elke 10 minuten of er herinneringen moeten gaan, voor bedrijven die dat bij Instellingen > Herinneringen hebben aangezet. Daarvoor moet de server aanstaan; een losse taakplanner is niet nodig. Met `AUTOMATION_INTERVAL_SECONDS` verander je hoe vaak er wordt gekeken.

### Online betalen

Elk bedrijf vult bij Instellingen > Online betalen zijn eigen Mollie-sleutel in. Het geld gaat rechtstreeks naar dat Mollie-account. De sleutel staat versleuteld in de database, net als de mailwachtwoorden.

Klanten openen de betaalpagina via `BETTER_AUTH_URL`. Dat moet dus een adres zijn dat zij kunnen bereiken. Begint het met `https://` en is het openbaar, dan meldt Mollie een betaling meteen. Anders vraagt weFactly de stand zelf op: als de klant terugkomt op de betaalpagina, en bij de controle die ook de herinneringen verstuurt.

Met een sleutel die begint met `test_` kun je alles proberen zonder echt geld.

### Bijwerken

Welke versie je hebt, staat in de app onderaan het menu rechtsboven. Wat er per versie is veranderd, lees je in [CHANGELOG.md](CHANGELOG.md).

Maak eerst een back-up met `npm run db:backup` en stop de app. Daarna:

```bash
git pull
npm ci
npm run db:migrate
npm run build
npm run start
```

## Ontwikkelen

Gebruik `npm run dev` in plaats van `build` en `start`; wijzigingen zie je dan direct. Controleer je code met `npm run lint` en `npm run build`. De richting en bouwvolgorde staan in [docs](docs/00-project-direction-for-copilot.md).

De app gebruikt poort 3200 en de database poort 5532, zodat ze andere programma's niet in de weg zitten.

### Een versie uitbrengen

1. Zet in `CHANGELOG.md` de punten onder "Nog niet uitgebracht" onder het nieuwe versienummer.
2. Voer `npm version 1.2.3 --no-git-tag-version` uit met dat nummer en leg beide wijzigingen vast op `main`.
3. Maak op GitHub een release met het label `v1.2.3` en dezelfde punten. GitHub bouwt dan vanzelf het Docker-image voor servers.

## Database

| Taak | Hoe |
| --- | --- |
| Tabellen wijzigen | Pas `src/db/schema` aan, dan `npm run db:generate` en `npm run db:migrate` |
| Back-up maken | In de app bij Beheer, Back-ups. Kan de app niet draaien: `npm run db:backup`, komt in `backups/` |
| Back-up van `npm run db:backup` terugzetten in een lege database | `pg_restore --no-owner --exit-on-error --dbname "$DATABASE_URL" backups/BESTAND.dump` |
| De afbeeldingen en verstuurde pdf's daarbij | `tar -xzf backups/BESTAND-bestanden.tar.gz -C MAP`, waarbij MAP de map uit `STORAGE_DIR` is |

### Back-ups

Bij Beheer, Back-ups maakt weFactly elke nacht een back-up van de database, de afbeeldingen en de verstuurde pdf's. Elke back-up wordt gecontroleerd door hem terug te zetten in een lege proefdatabase en elke tabel en elk bestand te vergelijken. De bestanden staan in `BACKUP_DIR`; stel daarnaast een kopie op een andere plek in.

- De databasegebruiker heeft het recht `CREATEDB` nodig voor de proefdatabase, en moet verbinding kunnen maken met de database `postgres`.
- weFactly gebruikt `pg_dump` en `pg_restore` van de server. Ontbreken die, dan gebruikt het de databasecontainer uit `compose.yaml`.
- Verwijder je een bedrijf definitief, dan haalt weFactly het standaard ook uit alle back-ups in de lijst, ook uit de kopie in online opslag. Bestanden die je zelf hebt gedownload of met `npm run db:backup` hebt gemaakt, blijven zoals ze zijn. Zet je zo'n oude back-up later terug in de app op dezelfde server, dan komt het verwijderde bedrijf niet terug.
- `BETTER_AUTH_SECRET` zit niet in de back-up. Bewaar die apart: zonder deze sleutel moeten mailwachtwoorden en betaalsleutels opnieuw worden ingevuld, en moet iedereen inloggen in twee stappen opnieuw instellen (`npm run inloggen:herstel -- --iedereen`).
- Een back-up is een gewoon `.tar`-bestand met `database.dump`, de map `bestanden` en een inhoudsopgave. Je kunt hem dus ook zonder weFactly terugzetten met `pg_restore`.

### Verhuizen naar een andere server

1. Installeer weFactly op de nieuwe server, met dezelfde `BETTER_AUTH_SECRET`. Gebruik PostgreSQL 17 of nieuwer.
2. Maak op de oude server een back-up, download die en zet de app stil.
3. Registreer op de nieuwe server een account, maak dat beheerder met `npm run beheerder` en importeer de back-up bij Beheer, Back-ups.
4. Zet de back-up terug en log in met je oude account.

Gebruik tussen twee servers altijd een versleutelde verbinding (`?sslmode=verify-full`) en zet de databasepoort niet open voor het hele internet.

## De template

| Wat wil je aanpassen? | Waar? |
| --- | --- |
| Kleuren, statuskleuren, hoeken, titels, labels en marges | `src/app/globals.css` |
| Lettertypes | `src/app/layout.tsx` |
| Menu-onderdelen | `src/lib/navigation.ts` |
| Menu en bovenbalk | `src/components/template/app-shell.tsx` |
| Titel en knoppen van een pagina | `src/components/template/page.tsx` |
| Overzichten | `src/components/template/data-table.tsx` |
| Paneel voor toevoegen en bewerken | `src/components/template/form-panel.tsx` |
| Paneel om iets te bekijken | `src/components/template/view-panel.tsx` |
| Eigen account | `src/components/template/account-panel.tsx` |
| Inloggen en registreren | `src/components/template/auth-card.tsx` |
| Formuliervelden | `src/components/template/form.tsx` |
| Tabs in een formulier | `src/components/template/form-tabs.tsx` |
| Instellingenpagina met Opslaan | `src/components/template/settings-form.tsx` |
| Uitleg in stappen | `src/components/template/help-steps.tsx` |
| Instellingen voor e-mail | `src/components/template/mail-settings.tsx` |
| Standaardteksten en invulwoorden van alle mails | `src/lib/mail/templates.ts` |
| Opmaak van alle mails | `src/lib/mail/layout.ts` |
| Scherm voor mailteksten | `src/components/template/mail-templates.tsx` |
| Tegels op het dashboard | `src/lib/dashboard.ts` en `src/app/(app)/dashboard/tiles.tsx` |
| Tegels verslepen | `src/components/template/tile-grid.tsx` |
| Grafieken | `src/components/template/trend-chart.tsx` en `ranking-chart.tsx` |
| Bel met meldingen | `src/components/template/notification-bell.tsx` |
| Submenu van Instellingen | `src/lib/settings-navigation.ts` |
| Kolommen van Instellingen | `src/components/template/settings-shell.tsx` |

Pagina's gebruiken deze bouwstenen en krijgen geen eigen opmaak. `src/app/(app)/klanten` is het voorbeeld voor een nieuw onderdeel.

Componenten in `src/components/ui` komen van shadcn. Een nieuwe voeg je toe met `npx shadcn@latest add <naam>`.

## Licentie

Copyright (C) 2026 de makers van weFactly.

weFactly is vrije software onder de [GNU Affero General Public License, versie 3](LICENSE) (AGPL-3.0-only). Je mag het gratis gebruiken, aanpassen en verspreiden. Verspreid je een aangepaste versie, of laat je anderen die via het internet gebruiken, dan moet je de broncode van die versie onder dezelfde licentie beschikbaar stellen. Pas in dat geval ook het adres in `src/lib/source-code.ts` aan. Er is geen garantie.

Het lettertype Geist in `assets/fonts` heeft een eigen licentie, zie [Geist-LICENSE.txt](assets/fonts/Geist-LICENSE.txt).
