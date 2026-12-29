# weFactly

Facturatie en administratie. De richting en bouwvolgorde staan in [docs](docs/00-project-direction-for-copilot.md).

## Starten

```bash
npm install
npm run dev
```

Het adres staat in de terminal, meestal http://localhost:3000.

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
| Formuliervelden | `src/components/template/form.tsx` |
| Submenu van Instellingen | `src/lib/settings-navigation.ts` |
| Kolommen van Instellingen | `src/components/template/settings-shell.tsx` |

Pagina's gebruiken deze bouwstenen en krijgen geen eigen opmaak. `src/app/(app)/klanten` is het voorbeeld voor een nieuw onderdeel.

Componenten in `src/components/ui` komen van shadcn. Een nieuwe voeg je toe met `npx shadcn@latest add <naam>`.
