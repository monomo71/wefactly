#!/usr/bin/env bash
# weFactly op een server installeren en beheren. Zonder opdracht zie je wat er kan.
set -euo pipefail
umask 077
cd "$(dirname "$0")"

stop() { echo "$*" >&2; exit 1; }
version() { sed -n 's/^  "version": "\(.*\)",$/\1/p' ../package.json; }
secret() { openssl rand -hex 32; }

need_docker() {
  command -v docker >/dev/null || stop "Docker ontbreekt. Installeer het met de stappen op https://docs.docker.com/engine/install/debian/"
  docker compose version >/dev/null 2>&1 || stop "Docker Compose ontbreekt. Installeer het pakket docker-compose-plugin."
  docker info >/dev/null 2>&1 || stop "Docker draait niet, of je mag het niet gebruiken. Probeer het met sudo."
}
need_install() { need_docker; [ -f .env ] || stop "weFactly is hier nog niet geïnstalleerd. Begin met: ./wefactly.sh installeren jouwdomein.nl"; }

# Haalt het kant-en-klare image op, of bouwt het zelf als dat er niet is.
get_image() {
  if [ "${1:-}" != "--bouwen" ] && docker compose pull --quiet app 2>/dev/null; then return; fi
  echo "weFactly wordt gebouwd. Dat duurt een paar minuten."
  docker compose build app
}

start() {
  if docker compose up -d --wait --wait-timeout 240; then return; fi
  docker compose logs --tail 40 app >&2
  return 1
}

install() {
  need_docker
  local domain="${1:-}"
  [ -f .env ] && stop "weFactly is hier al geïnstalleerd. Bijwerken doe je met: ./wefactly.sh bijwerken"
  [[ "$domain" =~ ^[a-z0-9.-]+$ ]] || stop "Geef je domein op, zonder https:// en zonder www: ./wefactly.sh installeren jouwdomein.nl"
  cat > .env <<ENV
# Geheimen van deze installatie. Bewaar een kopie op een veilige plek, niet bij de back-ups.
DOMAIN=$domain
WEFACTLY_VERSION=$(version)
DATABASE_PASSWORD=$(secret)
DATABASE_ADMIN_PASSWORD=$(secret)
BETTER_AUTH_SECRET=$(secret)
ENV
  get_image "${2:-}"
  start || stop "Starten is niet gelukt. Hierboven staat waarom."
  echo
  echo "weFactly draait op https://$domain"
  echo "1. Maak daar een account."
  echo "2. Maak dat account beheerder: ./wefactly.sh beheerder jouw@email.nl"
  echo "3. Bewaar een kopie van $(pwd)/.env op een veilige plek. Zonder dit bestand kun je versleutelde gegevens uit een back-up niet meer lezen."
}

# Een losse kopie naast de back-ups die weFactly zelf maakt. Het bestand komt op de server zelf te staan.
backup() {
  need_install
  mkdir -p kopieen
  local base
  base="kopieen/wefactly-$(date +%Y%m%d-%H%M%S)"
  docker compose up -d --wait database >/dev/null
  docker compose exec -T database pg_dump -U postgres -d wefactly --format=custom --no-owner --no-privileges > "$base.dump.bezig"
  docker compose run --rm --no-deps -T --entrypoint tar app -czf - -C /data/storage . > "$base-bestanden.tar.gz.bezig"
  mv "$base.dump.bezig" "$base.dump"
  mv "$base-bestanden.tar.gz.bezig" "$base-bestanden.tar.gz"
  echo "Kopie gemaakt: $(pwd)/$base.dump en $(basename "$base")-bestanden.tar.gz"
  # Alleen de laatste vijf bewaren.
  ls -1t kopieen/*.dump | tail -n +6 | while read -r old; do rm -f "$old" "${old%.dump}-bestanden.tar.gz"; done
}

set_version() { sed -i.oud "s/^WEFACTLY_VERSION=.*/WEFACTLY_VERSION=$1/" .env && rm -f .env.oud; }

update() {
  need_install
  local before after
  before="$(sed -n 's/^WEFACTLY_VERSION=//p' .env)"
  if [ "${1:-}" != "--bouwen" ]; then git -C .. pull --ff-only; fi
  after="$(version)"
  # Een gebouwde versie met hetzelfde nummer zou de oude overschrijven. Dan is er niets om naar terug te gaan.
  [ "$before" != "$after" ] || { echo "Je hebt al de nieuwste versie: $after."; return; }
  backup
  set_version "$after"
  if ! get_image "${1:-}"; then
    set_version "$before"
    stop "De nieuwe versie is niet opgehaald. weFactly draait nog op versie $before."
  fi
  if ! start; then
    echo "Versie $after start niet. weFactly gaat terug naar versie $before." >&2
    set_version "$before"
    start || stop "Ook versie $before start niet. De kopie van vóór het bijwerken staat in $(pwd)/kopieen."
    stop "weFactly draait weer op versie $before. Hierboven staat waarom versie $after niet startte."
  fi
  # De vorige versie blijft staan, oudere niet.
  docker images --format '{{.Repository}}:{{.Tag}}' ghcr.io/monomo71/wefactly | grep -vE ":($before|$after)$" | xargs -r docker image rm >/dev/null 2>&1 || true
  echo "weFactly is bijgewerkt van versie $before naar $after."
}

script() { need_install; docker compose exec -T app node "scripts/$1" "${@:2}"; }

case "${1:-}" in
  installeren) install "${2:-}" "${3:-}" ;;
  bijwerken) update "${2:-}" ;;
  kopie) backup ;;
  beheerder) script make-admin.mjs "${2:-}" ;;
  inloggen-herstellen) script reset-two-factor.mjs "${2:-}" ;;
  start) need_install; start || stop "Starten is niet gelukt." ;;
  stop) need_install; docker compose stop ;;
  status) need_install; docker compose ps ;;
  logboek) need_install; docker compose logs --tail 200 -f "${2:-app}" ;;
  *)
    cat <<'HELP'
Gebruik: ./wefactly.sh OPDRACHT

  installeren jouwdomein.nl        weFactly voor het eerst installeren
  bijwerken                        kopie maken en de nieuwste versie starten
  kopie                            losse kopie van database en bestanden maken
  beheerder jouw@email.nl          een account beheerder van weFactly maken
  inloggen-herstellen jouw@email.nl  de tweede stap van een account opnieuw laten instellen
  start, stop, status, logboek

Met --bouwen achter installeren of bijwerken bouw je weFactly zelf uit deze map.
HELP
    ;;
esac
