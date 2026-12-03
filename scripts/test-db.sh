#!/usr/bin/env bash
# Rejoue les migrations, le seed et les tests de RLS sur une base
# Postgres JETABLE — jamais sur le projet Supabase.
#
# Connexion par les variables standard de psql (PGHOST, PGPORT, PGUSER) :
#   PGHOST=localhost PGUSER=postgres npm run test:db
#
# Crée (ou recrée) la base « mjform_test » sur ce serveur.
set -euo pipefail
cd "$(dirname "$0")/.."
DB="mjform_test"
psql -d postgres -q -v ON_ERROR_STOP=1 -c "drop database if exists $DB" -c "create database $DB" 2>/dev/null
run() { psql -d "$DB" -q -v ON_ERROR_STOP=1 -f "$1" > /dev/null; echo "  ✓ $1"; }
echo "Base de test : $DB"
run supabase/tests/supabase-shim.sql
for f in supabase/migrations/*.sql; do run "$f"; done
run supabase/seed.sql
psql -d "$DB" -v ON_ERROR_STOP=1 -f supabase/tests/rls.test.sql | grep -E '^(ok|TOUS)'
