# Plan: weFactly online (stap 12)

Doel: weFactly draait veilig op internet, op een eigen domein, en gaat als versie 1.0.0 open voor klanten. Wie weFactly zelf installeert, gebruikt hetzelfde installatiepakket.

De volgorde is zo gekozen dat er pas echte gegevens op de server komen als beveiliging, back-ups en juridische teksten klaar zijn.

## De stappen

1. **Alles samenvoegen.** De website, nieuwsbrieven en mailings gaan naar de hoofdversie en komen uit als 0.13.0.
2. **Domein en mail.** Een eigen domein registreren, met een postvak en de regels SPF, DKIM en DMARC. Zonder die regels weigert Gmail de mail.
3. **Klaar voor internet.** Beveiliging die op een eigen computer niet nodig is:
   - inloggen in twee stappen, verplicht voor iedereen, zonder uitzondering (gebouwd, met een authenticator-app en herstelcodes);
   - daarna, als snelle extra manier: inloggen met vingerafdruk of gezicht (passkey). Die werkt alleen op het adres waarop hij is gemaakt, dus pas zinvol als het definitieve adres er is;
   - grenzen aan registreren, inloggen en mails aanvragen die niet te omzeilen zijn door een vals adres mee te sturen (gebouwd);
   - instellingen die de browser vertellen wat wel en niet mag op de pagina's (gebouwd);
   - een beveiligingscontrole van de hele app, met aandacht voor het scheiden van bedrijven (gedaan, gevonden problemen zijn hersteld).
4. **Installatiepakket.** (Gebouwd, zie [weFactly op een server](09-server.md) en, voor onze eigen server, [weFactly met Dockge](10-dockge.md).) Docker met de app, de database en een beveiligde verbinding (https) die zichzelf vernieuwt. Bijwerken gaat met één opdracht en maakt eerst een back-up.
5. **Server.** Een eigen server met Debian in de Europese Unie. Er komt geen aparte proefserver. Registreren blijft dicht tot versie 1.0.0, zodat de website al wel te bekijken is (schakelaar gebouwd, bij Beheer, Bedrijven).
6. **Back-ups en bewaking.**
   - Elke nacht een kopie op een andere plek, bij een andere aanbieder dan de server, en een keer echt terugzetten.
   - Een bericht als de site niet bereikbaar is, de schijf volloopt of een back-up mislukt.
7. **Verplichte pagina's.** (Gebouwd, de teksten moeten nog door een jurist worden nagelezen. De voorbeeldfactuur moet nog.) Nodig voor klanten en voor de goedkeuring door Mollie:
   - algemene voorwaarden, met verlengen en opzeggen;
   - privacyverklaring, ook over meekijken door de beheerder;
   - verwerkersovereenkomst, want bedrijven bewaren gegevens van hun klanten in weFactly;
   - disclaimer;
   - contactpagina met naam, adres, telefoonnummer, KVK-nummer, btw-nummer en IBAN. Die gegevens vult de beheerder in; ze staan niet in de code;
   - een voorbeeldfactuur, laten controleren door een boekhouder.
8. **Mollie en laatste controle.** Mollie beoordeelt de website. Daarna een echte betaling doen en terugbetalen, en mail en een nieuwsbrief aan meerdere adressen testen in Outlook, Gmail en Microsoft 365.
9. **Versie 1.0.0.** Registreren open, sociale media open en de eerste nieuwsbrief.

## Later, als er veel klanten zijn

- Een tweede server die klaarstaat als de eerste uitvalt.
- Meer servers naast elkaar, met een verdeler ervoor (load balancer). Daarvoor moeten bestanden op een gedeelde plek staan en mag automatisch werk maar op één server draaien. Bij de bouw van het installatiepakket houden we daar rekening mee.

## Wat er al is

- Back-ups in de app, met controle, terugzetten en een kopie naar online opslag.
- Verhuizen naar een andere server met een back-up.
- Bevestigen van een e-mailadres, blokkeren en verwijderen van bedrijven, en downloaden van een administratie.
- Geheimen zoals mailwachtwoorden staan versleuteld in de database.

## Nog te kiezen

- **Server:** welke aanbieder. Gewone webhosting is niet geschikt, omdat weFactly een eigen database en een programma nodig heeft dat altijd draait.
- **Wie de juridische teksten controleert.**

## Klaar als

- Een lege server met het installatiepakket en een back-up weer een werkende weFactly wordt.
- Alle tests ook tegen het installatiepakket goed zijn.
- Er geen bekende beveiligingsproblemen openstaan.
- Voorwaarden, privacyverklaring en verwerkersovereenkomst zijn gecontroleerd en online staan.
