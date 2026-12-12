#!/bin/bash
# One-time DB step for OSAI SSO, run as user osaiforum.
#   db-sso.sh <db-container> <forum-user-id> <mattermost-user-id>
# Creates the unique index on services.osai.id and binds the given forum
# account to the given chat account, by id only. Refuses to rebind.
set -euo pipefail
export XDG_RUNTIME_DIR=/run/user/$(id -u)
container=$1 forum_id=$2 mm_id=$3
[[ $forum_id =~ ^[A-Za-z0-9]{17}$ ]] || { echo "bad forum user id" >&2; exit 1; }
[[ $mm_id =~ ^[a-z0-9]{26}$ ]] || { echo "bad Mattermost user id" >&2; exit 1; }
podman exec -i "$container" sh -c 'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -tA' <<SQL
BEGIN;
CREATE UNIQUE INDEX IF NOT EXISTS "idx_Users_services_osai_id"
  ON "Users" ((services->'osai'->>'id')) WHERE services->'osai'->>'id' IS NOT NULL;
DO \$\$
DECLARE n int;
BEGIN
  SELECT count(*) INTO n FROM "Users" WHERE _id = '$forum_id';
  IF n <> 1 THEN RAISE EXCEPTION 'forum user $forum_id not found'; END IF;
  SELECT count(*) INTO n FROM "Users" WHERE services->'osai'->>'id' = '$mm_id' AND _id <> '$forum_id';
  IF n <> 0 THEN RAISE EXCEPTION 'chat id already bound to another forum user'; END IF;
  SELECT count(*) INTO n FROM "Users" WHERE _id = '$forum_id' AND services->'osai'->>'id' IS NOT NULL AND services->'osai'->>'id' <> '$mm_id';
  IF n <> 0 THEN RAISE EXCEPTION 'forum user already bound to a different chat id'; END IF;
END \$\$;
UPDATE "Users"
  SET services = jsonb_set(coalesce(services, '{}'::jsonb), '{osai}', jsonb_build_object('id', '$mm_id'))
  WHERE _id = '$forum_id';
SELECT _id, username, services->'osai'->>'id' FROM "Users" WHERE _id = '$forum_id';
COMMIT;
SQL
