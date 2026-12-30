#!/bin/sh
# Draait één keer, bij een lege database. weFactly krijgt een eigen gebruiker zonder beheerdersrechten.
# CREATEDB is nodig om een back-up te controleren in een proefdatabase.
set -eu
psql -v ON_ERROR_STOP=1 -v password="$WEFACTLY_PASSWORD" --username "$POSTGRES_USER" --dbname postgres <<'SQL'
create role wefactly login createdb nosuperuser nocreaterole password :'password';
create database wefactly owner wefactly;
SQL
