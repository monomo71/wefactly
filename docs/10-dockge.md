# weFactly met Dockge, een Cloudflare-tunnel en Tailscale

Deze manier is handig als je je server beheert met [Dockge](https://github.com/louislam/dockge). Bezoekers komen binnen via een Cloudflare-tunnel en jij beheert de server via Tailscale. Op de server staat dan geen enkele poort open naar internet.

Liever zonder Dockge en Cloudflare? Gebruik dan [het gewone installatiepakket](09-server.md).

## Wat je nodig hebt

- Een server met Debian 13, Docker en Dockge.
- Een domein dat bij Cloudflare staat, met een tunnel.
- Tailscale op de server en op je eigen computer.

## Installeren

1. Maak in Dockge een nieuwe stack met de naam `wefactly`.
2. Plak de inhoud van [compose.yaml](../docker/dockge/compose.yaml) in het grote vak.
3. Plak de inhoud van [voorbeeld.env](../docker/dockge/voorbeeld.env) in het vak `.env` en vul alles in. Maak elk geheim apart met `openssl rand -hex 32`.
4. Laat in Cloudflare de tunnel voor `jouwdomein.nl` verwijzen naar `http://app:3200`.
5. Druk op Deploy.
6. Open `https://jouwdomein.nl/registreren` en maak een account.
7. Maak dat account beheerder. Open de console van `app` in Dockge, kies `sh` en voer uit: `node scripts/make-admin.mjs jouw@email.nl`
8. Zet registreren dicht bij Beheer, Bedrijven, als nog niet iedereen een account mag maken.

**Bewaar een kopie van het vak `.env` op een veilige plek, niet bij je back-ups.** Zonder die geheimen zijn mailwachtwoorden en betaalsleutels uit een back-up niet meer te lezen.

## Bijwerken

Druk in Dockge op Update. weFactly maakt dan eerst een kopie van alle gegevens en werkt daarna zijn database bij. De kopie staat bij Beheer, Back-ups als "Vóór bijwerken" en verdwijnt na 30 dagen vanzelf. Lukt de kopie niet, dan start de nieuwe versie niet.

Start een nieuwe versie niet? Vul in `.env` bij `WEFACTLY_VERSION` het nummer van je vorige versie in en druk op Deploy. Zet het later terug op `latest`.

## In Cloudflare

- Laat `www.jouwdomein.nl` met een Redirect Rule doorverwijzen naar `jouwdomein.nl`.
- Zet Always Use HTTPS aan.
- Laat Rocket Loader, Email Address Obfuscation en Web Analytics uit. Die voegen scripts toe die weFactly om veiligheidsredenen tegenhoudt.
- Een bestand via de tunnel mag bij het gratis pakket maximaal 100 MB zijn. Is een back-up groter, zet het bestand dan eerst zelf op de server. Voer daar uit: `docker exec -i wefactly-app-1 sh -c 'cat > /data/backups/BESTAND' < BESTAND`, met twee keer de oorspronkelijke bestandsnaam. Klik daarna bij Beheer, Back-ups op Lijst bijwerken.
- Al het verkeer gaat langs Cloudflare. Noem Cloudflare dus in je privacyverklaring.

## Dockge veilig houden

Wie in Dockge kan, is de baas over de hele server. Maak Dockge daarom alleen bereikbaar via Tailscale. Zet hem niet in de Cloudflare-tunnel en laat zijn poort niet luisteren op het internetadres van de server. Let op: Docker gaat langs de gewone firewall heen, dus een regel in de firewall is niet genoeg. Laat Dockge daarom alleen op de server zelf luisteren en geef hem door via Tailscale:

1. Zet in de compose van Dockge bij `ports`: `127.0.0.1:5001:5001`
2. Voer op de server één keer uit: `tailscale serve --bg --tcp=5001 tcp://127.0.0.1:5001`

Dockge staat dan op `http://NAAM-VAN-DE-SERVER:5001`, alleen voor apparaten in jouw Tailscale. Dat blijft zo na een herstart.
