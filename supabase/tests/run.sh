#!/usr/bin/env bash
# Applies every migration to a throwaway Postgres database and runs the RLS tests.
# Needs a Postgres server you can reach with psql (set PG* env vars), e.g. in CI:
#   PGHOST=localhost PGUSER=postgres PGPASSWORD=postgres supabase/tests/run.sh
set -euo pipefail
cd "$(dirname "$0")/../.."

DB="${TEST_DB:-issues_test}"
psql -v ON_ERROR_STOP=1 -q -d postgres -c "drop database if exists $DB" -c "create database $DB"
# Roles are cluster-wide; ignore "already exists" from a previous run.
psql -q -d "$DB" -c "do \$\$ begin
  if not exists (select from pg_roles where rolname = 'authenticated') then
    create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  end if;
  if not exists (select from pg_roles where rolname = 'supabase_auth_admin') then
    create role supabase_auth_admin nologin;
  end if; end \$\$;"
sed '/^create role/d' supabase/tests/supabase-stub.sql | psql -v ON_ERROR_STOP=1 -q -d "$DB"
for f in supabase/migrations/*.sql; do
  echo "migrate: $f"
  psql -v ON_ERROR_STOP=1 -q -o /dev/null -d "$DB" -f "$f"
done
for f in supabase/tests/*.test.sql; do
  echo "test: $f"
  psql -v ON_ERROR_STOP=1 -q -o /dev/null -d "$DB" -f "$f"
done
echo "database tests passed"
