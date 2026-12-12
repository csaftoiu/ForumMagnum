# Cloudflare forum database

Use an independent PostgreSQL 15 cluster on mgmweb (SSH endpoint
`mgmweb.hopto.org:22`). The database listens on `127.0.0.1:15432`.
Run it under a dedicated Podman service account with a dedicated persistent
volume. The Cloudflare container opens its own SSH tunnel to reach it.

Three app replicas with `PG_MAX_CONNECTIONS=5` consume at most 15 connections.
The app role allows 20 to accommodate a replacing replica. The importer allows
five. PostgreSQL allows 35, leaving ten slots for operations and reserve.
Runtime replicas use a non-owner role and do not run migrations.

## One-time database setup

Perform this from a clean checkout at the approved `origin/main` commit. Check
the loopback port, service account and volume are unclaimed before provisioning.
Use rootless Podman as the dedicated database account (`osai-cf-pg`), with
its own subordinate UID/GID mappings. The SSH forwarding account is distinct.
Once approved, enable lingering for the database account so its user service
runs across logout and reboot.

```sh
set -eu
image=docker.io/pgvector/pgvector@sha256:a5d6858530e7969de86f546e075b1abb7fb875d002a7b3053154576ab7811a1a
db_dir="$(realpath osai/cloudflare/db)"
podman volume create osai-cf-pgdata
podman run --rm --network none \
  -v osai-cf-pgdata:/var/lib/postgresql/data \
  --entrypoint bash "$image" -ec \
  'chown postgres:postgres "$PGDATA"; exec gosu postgres initdb --auth-local=peer --auth-host=reject'
unit_dir="$HOME/.config/containers/systemd"
mkdir -p "$unit_dir"
cp "$db_dir/osai-cf-postgres.container" "$db_dir/pg_hba.conf" "$unit_dir/"
systemctl --user daemon-reload
systemctl --user start osai-cf-postgres.service
for attempt in $(seq 1 30); do
  if podman exec --user postgres osai-cf-postgres pg_isready -q -p 15432; then break; fi
  sleep 1
done
podman exec --user postgres osai-cf-postgres createdb -p 15432 -T template0 osai_cloudflare
```

Generate the schema input into a temporary file before submitting it. The
bootstrap creates the extensions, functions, views, indexes, roles and
migration baseline in one transaction. It refuses to run on an initialized
database. Initialize it before loading content.

```sh
sql="$(mktemp)"
trap 'rm -f -- "$sql"' EXIT
"$db_dir/bootstrap.sh" > "$sql"
podman exec -i --user postgres osai-cf-postgres \
  psql -X -v ON_ERROR_STOP=1 -p 15432 -d osai_cloudflare < "$sql"
podman exec -it --user postgres osai-cf-postgres \
  psql -X -p 15432 -d osai_cloudflare
```

Use psql's interactive `\password osai_cf_app` and
`\password osai_cf_import` commands to set independent SCRAM credentials.
The importer initially has database access and schema visibility only.
Grant its content and ledger privileges through the sync setup. Run future
migrations separately as the schema owner through the admin connection and
grant the app access to new application tables in the corresponding release.
The bootstrap schema includes the unique Mattermost identity index. Initial
content sync must run before serving traffic. The first admin signs in through
Mattermost using the account configured in `OSAI_ADMIN_MM_ID`. Keep the
profile-sync cursor separate from the imported content.

## Restricted SSH forwarding

Review [sshd.match.conf](sshd.match.conf) before changing mgmweb. Provision
`osai-cf-db` without a login password, elevated groups or an interactive
shell. Put its dedicated public key in the root-owned, readable
`/etc/ssh/osai-cf-db.authorized_keys` file with the options
`restrict,port-forwarding,permitopen="127.0.0.1:15432"`. Supply the private
key through the Worker secret store. Use the existing SSH endpoint's host key
from an independently trusted host record.

Prepare a candidate SSH configuration comprising the current configuration
plus the user-specific block at the end. Use `sshd -t -f <candidate>` to
validate syntax and `sshd -T -f <candidate> -C user=osai-cf-db,host=worker,addr=192.0.2.1`
to confirm TCP forwarding is local and limited to the exact database endpoint,
and that sessions, reverse forwarding, Unix socket forwarding, agent, X11,
password and interactive authentication are disabled. Compare the effective
configuration for the current operator and existing service accounts before
and after. Keep the existing authenticated admin session open. Back up the
original config, install the reviewed change and reload `sshd`. On failure,
restore the original and reload from the retained session.

Verify an authorized connection to the database through the tunnel, and
verify rejection of a session, reverse forward and a connection through a
local forward pointed at another port. A listening local forward alone does
not verify server-side permission. Check that the host listens on loopback
only and that a real Cloudflare container can run an authenticated PostgreSQL
query through this tunnel before release.

Use `PG_URL=postgresql://127.0.0.1:5432/osai_cloudflare` and
`PGUSER=osai_cf_app` in the container. Store `PGPASSWORD` separately as a
Worker secret, along with `FORUM_DB_SSH_PRIVATE_KEY`. Configure
`FORUM_DB_SSH_HOST`, `FORUM_DB_SSH_PORT`, `FORUM_DB_SSH_USER`,
`FORUM_DB_SSH_KNOWN_HOSTS` and `FORUM_DB_SSH_REMOTE_PORT` to match
the pinned SSH endpoint, forwarding account and loopback database port.
