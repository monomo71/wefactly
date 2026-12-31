# Wijzigingen

Alle versies van weFactly, de nieuwste bovenaan. Een versienummer bestaat uit drie delen, bijvoorbeeld 1.4.2:

- **1** gaat omhoog als je bij het bijwerken zelf iets moet aanpassen.
- **4** gaat omhoog bij nieuwe functies.
- **2** gaat omhoog als er alleen fouten zijn hersteld.

## Nog niet uitgebracht

Nog niets.

## 0.16.0

Achtste testversie, met bewaking van de server.

- Bewaking in Beheer: je ziet of de schijf, de back-ups, de e-mail en de automatische taken in orde zijn
- Een mail aan de beheerders als de schijf voor meer dan 80% vol is of er twee dagen geen goede back-up is, en nog een als het is opgelost
- Een tweede adres voor een bewakingsdienst van buiten: `/api/gezondheid/server`. Dat gaat af bij een bijna volle schijf of ontbrekende back-ups

## 0.15.1

Alleen herstelde fouten.

- Hersteld: een link in het menu of onderaan de website naar de pagina waar je al bent, gaat nu naar boven
- Hersteld: bellen vanaf de contactpagina werkte niet bij een nummer als +31 (0)6

## 0.15.0

Zevende testversie, met de pagina's die nodig zijn voor klanten en voor Mollie.

- Vier nieuwe pagina's voor de website staan klaar als concept: contact, algemene voorwaarden met verwerkersafspraken, privacy en disclaimer. Lees ze goed na voordat je ze publiceert
- Een contactformulier op de contactpagina. Berichten komen in je mail, en een antwoord gaat meteen naar de bezoeker
- Een blok met je bedrijfsgegevens, dat zichzelf invult. Bij Website, Bedrijfsgegevens kies je van welk bedrijf
- Bij registreren staat een link naar de voorwaarden en de privacyverklaring, zodra die online staan
- Oude inloggegevens worden na een maand gewist, en cookiekeuzes na een jaar

## 0.14.1

Alleen een herstelde fout.

- Hersteld: een kopie van de back-up naar Cloudflare R2 en andere strenge opslag mislukte met de melding MissingContentLength

## 0.14.0

Zesde testversie, klaar voor een server op internet.

**Let op bij het bijwerken:** iedereen stelt bij het eerstvolgende gebruik één keer inloggen in twee stappen in. Houd je telefoon bij de hand.

- Installeren op een server met één opdracht, met Docker, een eigen domein en een beveiligde verbinding. Bijwerken maakt eerst een kopie en gaat terug naar de vorige versie als de nieuwe niet start. De uitleg staat in docs/09-server.md
- Installeren en bijwerken met Dockge, achter een Cloudflare-tunnel. Bij elke nieuwe versie maakt weFactly dan eerst zelf een kopie. De uitleg staat in docs/10-dockge.md
- Registreren open of dicht zetten, bij Beheer, Bedrijven. Is het dicht, dan zien bezoekers dat het binnenkort kan en kunnen ze zich aanmelden voor de nieuwsbrief. Met een uitnodiging kan een account maken altijd
- Inloggen in twee stappen, verplicht voor iedereen: na je wachtwoord vul je een code in uit een authenticator-app
- Tien herstelcodes voor als je je telefoon kwijt bent, te downloaden of te kopiëren
- Op een eigen apparaat kun je de code 30 dagen overslaan
- Zelf een nieuwe telefoon koppelen of nieuwe herstelcodes maken, via je gebruikersmenu
- Een mail als er iets aan deze beveiliging verandert, met een eigen tekst bij Mailteksten
- De beheerder kan het inloggen van een gebruiker herstellen, op de kaart van het bedrijf. Voor een beheerder zelf kan dat op de server met `npm run inloggen:herstel`
- Wachtwoorden raden wordt per account geremd, ook als iemand steeds een ander adres gebruikt. Ook registreren en mails aanvragen heeft een grens. Staat weFactly achter een proxy, zet dan `TRUSTED_PROXIES=1` in `.env`
- De browser voert op elke pagina alleen nog scripts van weFactly zelf uit, en op de website die van Google en Meta als een bezoeker daar ja op zei
- Wie inloggen in twee stappen instelt, wordt op alle andere apparaten uitgelogd
- Een uitnodiging voor een eigenaar is alleen nog te zien voor eigenaars, en iemand moet eerst het eigen e-mailadres bevestigen. Uitnodigingen van iemand die weggaat vervallen
- Een naam kan geen webadres meer bevatten, zodat niemand via weFactly links naar onbekenden kan mailen
- Hersteld: door heel vaak tegelijk op een betaallink te klikken kon weFactly vastlopen
- `/api/gezondheid` laat een bewakingsdienst zien of weFactly en de database werken

## 0.13.0

Vijfde testversie, met een openbare website die je zelf beheert en nieuwsbrieven.

- Openbare website van weFactly, die je zelf beheert in Beheer. Standaard staat hij uit en komen bezoekers op de inlogpagina
- Pagina's maken en bewerken door blokken te slepen, met eigen teksten en afbeeldingen, een voorbeeld voor computer, tablet en telefoon, en automatisch bewaren als concept
- Kennisbank met rubrieken en een zoekfunctie, met 15 artikelen om mee te beginnen
- Pagina met veelgestelde vragen, met rubrieken en een zoekfunctie
- Blog met een overzicht en een eigen omslag per bericht
- Bezoekers laten weten of een artikel of antwoord hielp. In Beheer zie je hoe vaak
- Publiceren, offline halen en een vorige versie terugzetten
- Prijzen, een vergelijking van je pakketten en de wijzigingen per versie vullen zichzelf in
- Kant-en-klare pagina's voor prijzen, functies en wijzigingen
- Per pagina zien hoe hij in Google en bij delen staat, met een eigen of automatische afbeelding voor WhatsApp en LinkedIn
- Controle van alle pagina's op titel, omschrijving en afbeeldingen
- Een pagina die een ander adres krijgt, stuurt het oude adres door. Links in je teksten gaan mee
- Aanmelden bij Google en Bing, een lijst met alle pagina's voor zoekmachines en een keuze voor AI-bedrijven
- Nieuwsbrief: aanmelden op de website met bevestiging per mail, of bij Instellingen. Afmelden met één klik
- Nieuwsbrieven maken door blokken te slepen, bekijken en als proef naar jezelf sturen
- Nieuwsbrieven versturen aan iedereen die zich heeft aangemeld, alleen aan klanten of alleen aan wie nog geen klant is. Meteen of op een gekozen moment
- Per verzending zien hoeveel mails weg zijn en wie hem niet kreeg. Pauzeren, verdergaan en stoppen kan altijd
- Een eigen verzendadres voor nieuwsbrieven, ook via een externe verzendpartij, met een apart adres voor antwoorden. Wachtwoordmails en facturen blijven via het gewone postvak gaan
- Een waarschuwing als het domein van de afzender niet bestaat, want dan komt mail bij Gmail en andere niet aan
- Een maximum aantal nieuwsbrieven per dag, zodat je mailprovider je postvak niet blokkeert
- In Beheer zien wie zich heeft aangemeld, met het bewijs van toestemming
- Google Analytics, Google Ads en de Meta-pixel invullen in Beheer. Er laadt pas iets als een bezoeker het toestaat
- Cookiemelding waarbij weigeren even makkelijk is als toestaan. Zonder zulke diensten is er geen melding
- Pagina met alle cookies, die zichzelf invult
- Een rem op formulieren die iedereen kan versturen, tegen robots
- Het dashboard van de app staat nu op `/dashboard`

## 0.12.0

Vierde testversie, met pakketten en betalen via Mollie, tickets en meekijken bij een bedrijf.

- Pakketten in Beheer: namen, prijzen, limiet, bundelkorting en de toeslag voor betalen per kwartaal of per maand
- Zelf een pakket samenstellen en gratis weggeven aan een bedrijf, met of zonder einddatum
- Pakketten aan- of uitzetten in Beheer. Standaard staan ze uit en kan elk bedrijf zonder limiet factureren
- Limiet op het aantal definitieve facturen per maand, met een teller bij Facturen en een keuze als ze op zijn
- Pagina Pakket bij Instellingen: je pakket, de stand van deze maand, de prijzen en waarom per maand betalen meer kost
- Zelf een pakket kiezen en betalen via Mollie, per jaar, kwartaal of maand, met automatisch verlengen, wijzigen en opzeggen
- Mollie van weFactly zelf instellen in Beheer, los van de sleutels van bedrijven
- Voor elke betaling een factuur in het eigen bedrijf van de beheerder, die de klant per mail krijgt en zelf kan openen
- Bericht een week voor elke automatische afschrijving, en als een betaling niet lukt of wordt teruggeboekt
- Na een mislukte betaling 14 dagen de tijd om opnieuw te betalen, met een betaalknop en herinneringen halverwege en op de laatste dag. Het aantal dagen is in te stellen in Beheer
- Als beheerder inloggen bij een bedrijf om mee te kijken, met een reden. Het bedrijf ziet dat meteen op het scherm en kan het later terugzien bij Gebruikers. Standaard kun je alleen bekijken
- Hulp: elk bedrijf kan een vraag stellen, een probleem melden of een idee insturen, met een schermafbeelding
- Tickets in Beheer: antwoorden, notities maken, een status kiezen en meteen meekijken bij het bedrijf. Beide kanten krijgen een mail bij een nieuw bericht
- Bericht aan bedrijven waar 12 maanden niemand heeft ingelogd, en daarna aan de beheerder. Het aantal maanden is in te stellen

## 0.11.0

Derde testversie, met een uitgebreid Beheer: back-ups, overzicht van bedrijven, pauzeren, blokkeren en verwijderen.

- Nieuw logo van weFactly in het menu, op de inlogpagina's, in de mails van weFactly zelf en als icoon in de browser
- Grootte van het logo op offertes en facturen kiezen, met een voorbeeldfactuur
- Overzicht van bedrijven in Beheer: sinds wanneer, laatst actief en het aantal facturen per maand
- Een bedrijf pauzeren of blokkeren in Beheer, met een reden die het bedrijf op het scherm en in de mail leest
- Vaste redenen kiezen bij pauzeren, blokkeren, verwijderen en downloaden, of zelf een reden schrijven
- Een bedrijf verwijderen in stappen: aankondiging per mail met een einddatum, daarna alleen nog downloaden, herinneringen 14 dagen, 7 dagen en 1 dag vooraf, en pas daarna definitief verwijderen door de beheerder
- Een verwijderd bedrijf ook uit alle back-ups halen, zonder dat andere bedrijven eruit verdwijnen
- Elk bedrijf kan bij Instellingen zelf een back-up van de eigen administratie downloaden: Excel, losse CSV-bestanden en alle facturen en offertes als pdf, van één jaar of alles
- De administratie van een bedrijf downloaden in Beheer, met een reden die de eigenaar in een mail krijgt
- Back-ups in Beheer: elke nacht automatisch, of met één knop
- Elke back-up wordt gecontroleerd door hem terug te zetten in een lege proefdatabase en alles te vergelijken
- Back-ups downloaden, importeren en terugzetten
- Zelf kiezen hoeveel dagen, weken en maanden er bewaard blijven
- Kopie van elke back-up in online opslag die S3 ondersteunt
- Mail aan de beheerders als een back-up mislukt

Het logo staat voortaan standaard op Middel, dat is kleiner dan eerst. Facturen en verstuurde offertes die er al zijn, houden het grote logo.

Voor de back-ups heeft weFactly `pg_dump` nodig. Draait de database met Docker zoals in de uitleg, dan hoef je niets te doen. Anders installeer je de PostgreSQL-client op de server.

## 0.10.0

Tweede testversie, met online betalen, herinneringen en een nieuw dashboard.

- Offertes en facturen bekijken in een schuifpaneel
- Offertes en facturen dupliceren
- Klanten en producten bekijken op één kaart
- Eigen account wijzigen: naam, profielfoto en wachtwoord
- Eigen teksten en kleuren voor alle mails, met invulwoorden zoals [naam]
- Mails met logo en bedrijfsgegevens
- Klant bedanken na een betaling
- Een collega een mail sturen om een nieuw wachtwoord in te stellen
- Logboek van alle verstuurde mails, met de verstuurde pdf en het antwoord van de mailserver
- Apart e-mailadres voor facturen per klant
- Meldingen achter een bel bovenin, met het aantal ongelezen
- Creditnota maken met een eigen knop bij Facturen
- Schuifpanelen openen en sluiten rustiger
- Deelbetalingen vastleggen, met bedrag, datum en betaalwijze
- Aanbetaling op een factuur, met een eigen betaaldatum op de pdf en in de mail
- Creditfacturen worden meteen verrekend met wat er nog openstaat
- Herinneringen en aanmaningen, automatisch of met de hand, met instelbare dagen en teksten
- Herinnering voor een offerte die bijna verloopt
- Klanten zijn zakelijk of particulier; een particulier krijgt nooit herinnerings- of aanmaningskosten
- Dashboard laat zien welke facturen aandacht nodig hebben, met advies
- Facturen online laten betalen via je eigen Mollie-account, met een betaalknop en QR-code in de mail
- Bedankmail na elke online betaling, ook na een aanbetaling of deelbetaling
- Op de factuur staat wat er al betaald is en wat er nog openstaat
- Profielfoto's zijn rond
- Omzetgrafiek per week, maand, kwartaal of jaar, als staven, lijn of tabel, over een periode naar keuze
- Omzet vergelijken met de vorige periode, een jaar eerder of vanaf een eigen datum
- Best verkochte producten en beste klanten op het dashboard
- Eigen indeling van het dashboard: tegels verslepen, breder maken en verbergen

Bij het bijwerken komen alle bestaande klanten op particulier te staan. Zet zakelijke klanten zelf om. Automatisch versturen staat uit tot je het aanzet.

## 0.9.0

Eerste genummerde versie, om te testen.

- Klanten met meerdere contactpersonen en klantgroepen
- Producten met prijs in- en exclusief btw, eenheden en afbeelding
- Offertes met pdf, om te zetten naar een factuur
- Facturen met doorlopende nummering, pdf met logo, betalingen en creditfacturen
- Offertes en facturen mailen via een eigen mailserver, Google of Microsoft 365 (Microsoft is nog niet met een echt account getest)
- Dashboard met omzet, openstaande en verlopen facturen
- Meerdere bedrijven en gebruikers, met rollen en uitnodigingen
- Wachtwoord vergeten en e-mailadres bevestigen
- Beheeromgeving voor de hele installatie
