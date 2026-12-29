#!/bin/sh
# Bewaart de hele database in backups/. Terugzetten staat in README.md.
set -eu
mkdir -p backups
file="backups/wefactly-$(date +%Y%m%d-%H%M%S).dump"
trap 'rm -f "$file.tmp"' EXIT
docker compose exec -T database pg_dump -U wefactly -d wefactly --format=custom --no-owner > "$file.tmp"
mv "$file.tmp" "$file"
echo "Back-up gemaakt: $file"
