# Bouwvolgorde weFactly v7

> "100% tevredenheid: geen half werk, geen sprongen zonder basis."

Elk onderdeel wordt helemaal werkend gemaakt, inclusief database, voordat het volgende begint.

1. **Template:** AppShell, overzicht, formulierpaneel en instellingen in drie kolommen. Klaar.
2. **Fundament:** PostgreSQL, login, organisaties, rollen en een eenvoudige beheeromgeving voor de SaaS-eigenaar. Klaar, behalve e-mail: verificatie, wachtwoord vergeten en uitnodigingen per mail volgen zodra er een mailserver is, en moeten er zijn voor de app online gaat. Alle bedrijfsdata krijgt een `organization_id`.
3. **Instellingen en Klanten:** bedrijfsgegevens, nummerreeksen, btw en standaarden. Klaar, behalve het bedrijfslogo: dat volgt bij de factuur-pdf. Het Administratie-menu gaat op in Instellingen.
   - Een klant heeft meerdere contactpersonen, waarvan één hoofdcontact.
   - Klantgroepen beheer je zelf in Instellingen.
   - Klantgegevens zijn uit te breiden: het klantpaneel krijgt tabs, zodat er later onderdelen bij kunnen.
4. **Producten:** bewust eenvoudig: naam, omschrijving, groep, prijs, maximale hoeveelheid en afbeelding. Klaar. Uitbreidingen, zoals eenheden, staffelprijzen en voorraad, komen later als module.
5. **Facturen met pdf:** eerste werkende versie. Daarna wordt de oude code verwijderd.
6. **Offertes en Dashboard:** offerte naar factuur, en een dashboard met alleen echte cijfers.
7. **Abonnementen, marketplace en licenties:** zie `docs/05-marketplace-plugin-strategy.md`.

## Vragen bij elke nieuwe functie
1. Hoort dit bij Core of bij de marketplace?
2. Werkt de basis waarop dit bouwt al volledig?
3. Kan het met de bestaande template-bouwstenen?
4. Maakt dit de app sneller en duidelijker?

Bij twijfel: eerst documenteren, niet bouwen.
