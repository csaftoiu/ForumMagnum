#!/usr/bin/env bash
# Emit the one-time schema transaction for psql. The database must already exist.
set -euo pipefail

db_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
case "${1:-}" in
  "") prelude=bootstrap.sql ;;
  --managed) prelude=bootstrap-managed.sql ;;
  *) printf 'Usage: %s [--managed]\n' "$0" >&2; exit 2 ;;
esac
if (( $# > 1 )); then
  printf 'Usage: %s [--managed]\n' "$0" >&2
  exit 2
fi
cat "$db_dir/$prelude" "$db_dir/../../../schema/accepted_schema.sql" "$db_dir/finish.sql" "$db_dir/forum-grants.sql"

# Use the same names and MD5 hashes as Umzug's skipMigrationsAfterDatabaseInit.
for migration in "$db_dir"/../../../packages/lesswrong/server/migrations/*.ts; do
  name="${migration##*/}"
  [[ "$name" != *.d.ts ]] || continue
  if [[ ! -f "$migration" || ! "$name" =~ ^[0-9]{8}T[0-9]{6}\.[a-zA-Z0-9_.-]+\.ts$ || "$name" == *.auto.ts ]]; then
    printf 'Unexpected migration file: %s\n' "$name" >&2
    exit 1
  fi
  hash="$(md5sum < "$migration")"
  printf "INSERT INTO migration_log (name, hash, start_time, end_time) VALUES ('%s', '%s', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);\n" "$name" "${hash%% *}"
done

printf 'COMMIT;\n'
