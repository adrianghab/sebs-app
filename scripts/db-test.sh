#!/usr/bin/env bash
# Applies the migrations to a throwaway local Postgres database with a stubbed
# Supabase auth schema, then runs the workflow and access-rule tests.
set -euo pipefail
cd "$(dirname "$0")/.."

DB="${TEST_DB:-ed_test}"
PSQL=(psql -v ON_ERROR_STOP=1 -q -X)

# With PGURL (CI), connect by URL; otherwise use the local postgres superuser.
run_admin() { if [ -n "${PGURL:-}" ]; then "${PSQL[@]}" "$PGURL" -c "$1"; else sudo -u postgres "${PSQL[@]}" -c "$1"; fi; }
run_db() { if [ -n "${PGURL:-}" ]; then "${PSQL[@]}" "${PGURL%/*}/$DB" "$@"; else sudo -u postgres "${PSQL[@]}" -d "$DB" "$@"; fi; }

run_admin "drop database if exists $DB;"
for r in anon authenticated service_role; do run_admin "drop role if exists $r;" >/dev/null 2>&1 || true; done
run_admin "create database $DB;"

run_db -f supabase/tests/00_stub_supabase.sql
for f in supabase/migrations/*.sql; do
  echo "migrate: $f"
  run_db -f "$f"
done
run_db -f supabase/tests/10_workflow_rls.sql 2>&1 | sed -n 's/^psql.*NOTICE:  //p; s/^NOTICE:  //p; /ALL TESTS PASSED/p; /ERROR/p'

# Seed must also load cleanly on top of the migrations.
run_db -c "truncate auth.users cascade;" >/dev/null
run_db -f supabase/seed.sql
echo "seed: ok ($(run_db -tAc 'select count(*) from public.jobs') jobs)"
