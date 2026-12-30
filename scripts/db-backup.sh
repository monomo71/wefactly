#!/bin/sh
# Bewaart de hele database en de afbeeldingen in backups/. Terugzetten staat in README.md.
set -eu
# Alleen leesbaar voor wie de back-up maakt.
umask 077
mkdir -p backups
base="backups/wefactly-$(date +%Y%m%d-%H%M%S)"
trap 'rm -f "$base.dump.tmp" "$base-bestanden.tar.gz.tmp"' EXIT
docker compose exec -T database pg_dump -U wefactly -d wefactly --format=custom --no-owner > "$base.dump.tmp"
mv "$base.dump.tmp" "$base.dump"
echo "Back-up gemaakt: $base.dump"

storage="${STORAGE_DIR:-$(sed -n 's/^STORAGE_DIR=//p' .env)}"
storage="${storage:-storage}"
if [ -d "$storage" ]; then
  tar -czf "$base-bestanden.tar.gz.tmp" -C "$storage" .
  mv "$base-bestanden.tar.gz.tmp" "$base-bestanden.tar.gz"
  echo "Afbeeldingen bewaard: $base-bestanden.tar.gz"
fi
