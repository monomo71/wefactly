# Bouwvolgorde weFactly v7

> "100% tevredenheid: geen half werk, geen sprongen zonder basis."

Elk onderdeel wordt helemaal werkend gemaakt, inclusief database, voordat het volgende begint.

1. **Template:** AppShell, overzicht, formulierpaneel en instellingen in drie kolommen. Klaar.
2. **Fundament:** PostgreSQL, login, organisaties, rollen en een eenvoudige beheeromgeving voor de SaaS-eigenaar. Klaar, inclusief e-mail: adres bevestigen, wachtwoord vergeten en uitnodigingen. Alle bedrijfsdata krijgt een `organization_id`.
3. **Instellingen en Klanten:** bedrijfsgegevens, nummerreeksen, btw en standaarden. Klaar, inclusief het bedrijfslogo. Het Administratie-menu gaat op in Instellingen.
   - Een klant heeft meerdere contactpersonen, waarvan één hoofdcontact.
   - Klantgroepen beheer je zelf in Instellingen.
   - Klantgegevens zijn uit te breiden: het klantpaneel krijgt tabs, zodat er later onderdelen bij kunnen.
4. **Producten:** bewust eenvoudig: naam, omschrijving, groep, prijs, eenheid, maximale hoeveelheid en afbeelding. Klaar. Uitbreidingen, zoals staffelprijzen en voorraad, komen later als module.
5. **Facturen met pdf:** concept, definitief met nummer, pdf met logo, betalingen en creditfacturen. Klaar: dit is de eerste werkende versie. Daarna wordt de oude code verwijderd.
6. **Offertes en Dashboard:** offerte met pdf en statussen, met één klik een conceptfactuur, en een dashboard met alleen echte cijfers. Klaar.
   - **E-mail:** offertes en facturen gaan met pdf naar de klant, vanaf het eigen adres van het bedrijf (SMTP, Google of Microsoft 365). Klaar.

Versie 0.9.0 is de testversie met stap 1 tot en met 6. Daarna, elke stap eerst besproken en dan pas gebouwd:

7. **Verbeterpunten:** kleine verbeteringen aan wat er al is.
8. **Beheer:** wensen voor de beheeromgeving. Voorstel om mee te nemen: registreren kunnen afschermen en automatische back-ups.
9. **Pakketten en betalen:** welke pakketten er zijn, wat erin zit en hoe een bedrijf weFactly betaalt.
10. **CMS:** de openbare website van weFactly zelf beheren.
11. **Mailings:** mailings naar de klanten van weFactly.
12. **Online zetten:** het basis-facturatiesysteem, versie 1.0.0.
13. **Marketplace en losse modules:** zie `docs/05-marketplace-plugin-strategy.md`. Abonnementen (facturen die zich herhalen) worden een module in de marketplace en horen niet bij de basis.

Nog te bespreken:

- Stap 9: gaat betalen alleen over de pakketten, of kan een klant ook een factuur online betalen?
- Stap 11: zijn mailings alleen voor de eigenaar van weFactly, of krijgt elk bedrijf ze voor de eigen klanten?

## Vragen bij elke nieuwe functie
1. Hoort dit bij Core of bij de marketplace?
2. Werkt de basis waarop dit bouwt al volledig?
3. Kan het met de bestaande template-bouwstenen?
4. Maakt dit de app sneller en duidelijker?

Bij twijfel: eerst documenteren, niet bouwen.
