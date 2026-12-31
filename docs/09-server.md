# weFactly op een server

Met dit pakket draait weFactly op een eigen server, met een beveiligde verbinding die zichzelf vernieuwt. Er draaien drie onderdelen: weFactly, de database en Caddy. Alleen Caddy is vanaf internet te bereiken.

Beheer je je server met Dockge en een Cloudflare-tunnel? Lees dan [weFactly met Dockge](10-dockge.md).

## Wat je nodig hebt

- Een server met Debian 13 (andere Linux-versies met Docker werken ook), minimaal 2 processorkernen, 4 GB geheugen en 40 GB schijf. Voor veel bedrijven liever 4 kernen, 8 GB en 80 GB of meer.
- Een domein. Laat `jouwdomein.nl` en `www.jouwdomein.nl` verwijzen naar het IPv4-adres van de server (A-record) en het IPv6-adres (AAAA-record).
- Poort 80 en 443 open voor iedereen, en poort 22 (SSH) voor jezelf. Andere poorten blijven dicht.
- [Docker](https://docs.docker.com/engine/install/debian/) met Compose, en Git.

## Installeren

```bash
git clone https://github.com/monomo71/wefactly.git
cd wefactly/docker
./wefactly.sh installeren jouwdomein.nl
```

Het script maakt alle wachtwoorden en geheimen zelf en zet ze in `docker/.env`. **Bewaar een kopie van dat bestand op een veilige plek, niet bij je back-ups.** Zonder dit bestand zijn mailwachtwoorden en betaalsleutels uit een back-up niet meer te lezen.

Daarna:

1. Open `https://jouwdomein.nl/registreren` en maak een account.
2. Maak dat account beheerder: `./wefactly.sh beheerder jouw@email.nl`
3. Is de server nog niet voor iedereen bedoeld, of alleen voor jezelf? Zet registreren dan meteen dicht bij Beheer, Bedrijven. Uitgenodigde mensen kunnen daarna nog wel een account maken.
4. Stel bij Beheer de mail in, en bij Back-ups een kopie op een andere plek.

## Beheren

Voer deze opdrachten uit in de map `docker`:

| Opdracht | Wat het doet |
| --- | --- |
| `./wefactly.sh bijwerken` | Maakt een kopie, haalt de nieuwste versie op en start die. Start die niet, dan gaat weFactly terug naar de vorige versie |
| `./wefactly.sh kopie` | Losse kopie van de database en bestanden in `docker/kopieen`. De laatste vijf blijven bewaard |
| `./wefactly.sh beheerder jouw@email.nl` | Maakt een account beheerder van weFactly |
| `./wefactly.sh inloggen-herstellen jouw@email.nl` | Laat iemand de tweede stap opnieuw instellen. Met `--iedereen` geldt het voor alle gebruikers |
| `./wefactly.sh status` | Laat zien wat er draait |
| `./wefactly.sh logboek` | Laat meldingen van weFactly zien. Met `caddy` of `database` erachter die van dat onderdeel |
| `./wefactly.sh stop` en `start` | Zet alles stil of weer aan. De gegevens blijven staan |

De gewone back-ups maakt weFactly zelf, elke nacht, bij Beheer, Back-ups. De losse kopie is bedoeld voor vlak voor het bijwerken.

## Alles terugzetten op een nieuwe server

1. Installeer weFactly op de nieuwe server met de stappen hierboven.
2. Zet in `docker/.env` de oude waarde van `BETTER_AUTH_SECRET` terug en voer `./wefactly.sh start` uit.
3. Maak een account, maak dat beheerder en importeer de back-up bij Beheer, Back-ups. Zet die daarna terug.
4. Log in met je oude account.

## Bewaking

`https://jouwdomein.nl/api/gezondheid` antwoordt met 200 als weFactly en de database werken, en anders met 503. Laat een bewakingsdienst dat adres elke paar minuten bekijken. Doe dat ook met `/api/gezondheid/server`: dat antwoordt met 503 als de schijf voor 90% vol is of er twee dagen geen goede back-up is. Hoe de server ervoor staat zie je in Beheer, bij Bewaking.

Bij een schijf die voor 80% vol is mailt weFactly de beheerders. Wil je een andere grens, zet dan `DISK_WARN_PERCENT` in `.env`.

## Zo is het beveiligd

- weFactly draait zonder beheerdersrechten en kan zijn eigen programma niet wijzigen.
- De database heeft geen verbinding met internet. weFactly gebruikt een eigen databasegebruiker zonder beheerdersrechten, zodat ook een vreemde back-up niets op de server kan uitvoeren.
- Het bestand met geheimen en de losse kopieën zijn alleen leesbaar voor wie weFactly heeft geïnstalleerd.
