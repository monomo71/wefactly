# weFactly

Facturatie en administratie. De richting en bouwvolgorde staan in [docs](docs/00-project-direction-for-copilot.md).

## Starten

Eerste keer: kopieer `.env.example` naar `.env` en vul de waarden in. Daarna:

```bash
npm install
npm run db:start      # database starten (Docker)
npm run db:migrate    # tabellen aanmaken of bijwerken
npm run dev           # app starten
```

De app draait op http://localhost:3200 en de database op poort 5532. Die poorten zijn gekozen zodat weFactly naast LeadKompas kan draaien.

Jezelf beheerder van weFactly maken: registreer eerst in de app en voer dan `npm run beheerder -- jouw@email.nl` uit. De beheeromgeving staat op `/beheer`.

## Database

| Taak | Hoe |
| --- | --- |
| Tabellen wijzigen | Pas `src/db/schema` aan, dan `npm run db:generate` en `npm run db:migrate` |
| Back-up maken | `npm run db:backup`, komt in `backups/`: de database en de afbeeldingen |
| Back-up terugzetten in een lege database | `pg_restore --no-owner --exit-on-error --dbname "$DATABASE_URL" backups/BESTAND.dump` |
| Afbeeldingen terugzetten | `tar -xzf backups/BESTAND-bestanden.tar.gz -C MAP`, waarbij MAP de map uit `STORAGE_DIR` is |

Verhuizen naar een andere server:

1. Zet de app stil, zodat er niets meer verandert.
2. Maak een back-up en zet die terug in een lege PostgreSQL-database op de nieuwe server (versie 17 of nieuwer).
3. Zet de afbeeldingen terug en stel `STORAGE_DIR` in.
4. Zet het nieuwe adres in `DATABASE_URL` en start de app.

Gebruik tussen twee servers altijd een versleutelde verbinding (`?sslmode=verify-full`) en zet de databasepoort niet open voor het hele internet.

## De template

| Wat wil je aanpassen? | Waar? |
| --- | --- |
| Kleuren, hoeken, titels, labels en marges | `src/app/globals.css` |
| Lettertypes | `src/app/layout.tsx` |
| Menu-onderdelen | `src/lib/navigation.ts` |
| Menu en bovenbalk | `src/components/template/app-shell.tsx` |
| Titel en knoppen van een pagina | `src/components/template/page.tsx` |
| Overzichten | `src/components/template/data-table.tsx` |
| Paneel voor toevoegen en bewerken | `src/components/template/form-panel.tsx` |
| Inloggen en registreren | `src/components/template/auth-card.tsx` |
| Formuliervelden | `src/components/template/form.tsx` |
| Tabs in een formulier | `src/components/template/form-tabs.tsx` |
| Instellingenpagina met Opslaan | `src/components/template/settings-form.tsx` |
| Submenu van Instellingen | `src/lib/settings-navigation.ts` |
| Kolommen van Instellingen | `src/components/template/settings-shell.tsx` |

Pagina's gebruiken deze bouwstenen en krijgen geen eigen opmaak. `src/app/(app)/klanten` is het voorbeeld voor een nieuw onderdeel.

Componenten in `src/components/ui` komen van shadcn. Een nieuwe voeg je toe met `npx shadcn@latest add <naam>`.
