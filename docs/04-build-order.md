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

7. **Verbeterpunten:**
   - Bekijken in een schuifpaneel, dupliceren, klant- en productkaart, eigen account met foto en wachtwoord. Klaar.
   - Mailteksten en kleuren aanpassen, met invulwoorden zoals [naam] en [bedrijf]. Klaar.
   - Logboek van verstuurde mails, apart factuuradres, meldingen achter een bel en een knop voor de creditnota. Klaar.
   - Deelbetalingen en aanbetalingen. Klaar.
   - Herinneringen en aanmaningen, automatisch of met de hand. Klaar.
     - Elk bedrijf stelt zelf het aantal dagen in: voor het verlopen van een offerte en na de vervaldatum van een factuur. Voorstel: 3, 10, 17 en 31 dagen na de vervaldatum.
     - Ter incasso gaat altijd met de hand.
     - Het dashboard krijgt een tegel met facturen die aandacht nodig hebben, met advies: bellen, aanmanen of ter incasso.
     - Per klant staat vast of die zakelijk of particulier is. Particulieren betalen nooit herinnerings-, aanmanings- of administratiekosten.
   - Facturen online betalen, met Mollie. Hoort bij de basis; het bedrijf betaalt zelf de kosten van de betaaldienst. Klaar. Stripe wordt later een betaalde module, zie stap 13.
     - In de mail komt een knop "Nu betalen" met een QR-code. Niet op de factuur, want bij twee pagina's komt de code op de laatste te staan.
     - De link gaat naar een betaalpagina van weFactly die toont wat er op dat moment openstaat, zodat hij ook na een aanbetaling of deelbetaling klopt en mee kan in herinneringen.
   - Dashboard met grafieken naar keuze en een eigen indeling per gebruiker. Nieuwe modules voegen hier hun eigen tegels toe. Klaar.
8. **Beheer:** wensen voor de beheeromgeving. Voorstel om mee te nemen: registreren kunnen afschermen en automatische back-ups.
9. **Pakketten en betalen:** welke pakketten er zijn, wat erin zit en hoe een bedrijf weFactly betaalt.
10. **CMS:** de openbare website van weFactly zelf beheren.
11. **Mailings:** mailings naar de klanten van weFactly.
12. **Online zetten:** het basis-facturatiesysteem, versie 1.0.0.
13. **Marketplace en losse modules:** zie `docs/05-marketplace-plugin-strategy.md`. Abonnementen (facturen die zich herhalen) worden een module in de marketplace en horen niet bij de basis. Online betalen via Stripe wordt een betaalde module.

Besloten:

- **Openbaar:** het hele systeem blijft open source, ook het CMS, de mailings en de modules.
- **Geen licentiecodes:** wie weFactly zelf installeert, krijgt alle modules zonder limiet.
- **Mollie op twee plekken, los van elkaar:** de eigenaar van weFactly ontvangt er geld mee voor pakketten en modules. Een bedrijf kan een eigen Mollie-sleutel invullen, zodat klanten een factuur online kunnen betalen.
- **Pakketten:** gratis tot ongeveer 6 facturen per maand, met alleen factureren. Voor € 1 per maand onbeperkt factureren, zonder modules. Modules hebben elk een eigen prijs en zijn aan en uit te zetten.
- **Mailings op twee plekken:** in Beheer voor de eigenaar van weFactly (stap 11) en later als module voor bedrijven (stap 13). Grote aantallen gaan via een externe verzendpartij, waarschijnlijk met tegoed (credits).

Nog te bespreken bij stap 9:

- Is € 1 inclusief of exclusief btw, en betaal je per maand of per jaar?
- Wat valt er precies onder gratis, en wat gebeurt er bij de zevende factuur?

## Vragen bij elke nieuwe functie
1. Hoort dit bij Core of bij de marketplace?
2. Werkt de basis waarop dit bouwt al volledig?
3. Kan het met de bestaande template-bouwstenen?
4. Maakt dit de app sneller en duidelijker?

Bij twijfel: eerst documenteren, niet bouwen.
