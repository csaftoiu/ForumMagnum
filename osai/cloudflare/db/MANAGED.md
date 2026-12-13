# Managed PostgreSQL for Cloudflare ForumMagnum

Use a dedicated managed cluster or project and an empty database named
`osai_cloudflare`. The app talks PostgreSQL over verified TLS from its
Cloudflare container. The import job and maintenance client also use the
direct provider endpoint. Keep runtime, importer and administrator credentials
separate. Cloudflare’s [PlanetScale integration](https://developers.cloudflare.com/hyperdrive/planetscale/)
can bill a PlanetScale Postgres database through the Cloudflare account.
Use a provider-authorized PostgreSQL administrator to prepare the database.
Create the logical database with a durable administration role as owner. If
using a short-lived setup login, use a provider-supported membership that
can explicitly assume that owner. Confirm the effective owner using
`SELECT current_user, pg_get_userbyid(datdba) FROM pg_database WHERE
datname = current_database()`. Run the bootstrap and importer grants as that
owner, including when authenticating with a temporary setup login.

## Prepare and bootstrap

Select the direct primary endpoint. For PlanetScale, port 5432 avoids the
automatic PgBouncer pool on 6432. Provider capacity must allow at least 16
unreserved PostgreSQL connections. Set the Worker pool to three per replica. Three app
replicas use up to nine connections, and the 12-connection app role limit
allows a fourth process during replacement. The importer has one connection
for one run, and three connections are budgeted for operations. Verify the
actual unreserved capacity and deduct provider and other workload usage
before release. The SQL guard checks the server-wide unreserved ceiling.

With a current libpq client, set `PGHOST`, `PGPORT`, `PGDATABASE`, and the
administrator’s `PGUSER` in the environment. Use `PGSSLMODE=verify-full` and
the provider’s CA trust settings. For a public CA and current libpq,
`PGSSLROOTCERT=system` selects the local trust store. Keep the password in an
owner-only password file supplied through `PGPASSFILE`.

On the empty database, have the provider administrator install the six
[required extensions](https://planetscale.com/docs/postgres/extensions) in
`public`. If provider privileges require a separate installation mechanism,
use it before starting the schema transaction. PlanetScale documents
[pgvector installation](https://planetscale.com/docs/postgres/extensions/pgvector)
as privileged SQL requiring no restart. Verify the authorized installation
path for the target branch before changing extension settings.

```sql
CREATE EXTENSION IF NOT EXISTS btree_gin WITH SCHEMA public;
CREATE EXTENSION IF NOT EXISTS cube WITH SCHEMA public;
CREATE EXTENSION IF NOT EXISTS earthdistance WITH SCHEMA public;
CREATE EXTENSION IF NOT EXISTS intarray WITH SCHEMA public;
CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA public;
CREATE EXTENSION IF NOT EXISTS vector WITH SCHEMA public;
```

From a clean checkout of the approved main commit, generate the same accepted
schema, indexes, profile cursor and migration baseline used on a self-managed
cluster. The managed administrator retains ownership and creates the app and
importer roles with bounded connections and no administrative role memberships.

```sh
umask 077
sql="$(mktemp)"
trap 'rm -f -- "$sql"' EXIT
osai/cloudflare/db/bootstrap.sh --managed > "$sql"
psql -X -v ON_ERROR_STOP=1 -f "$sql"
psql -X -v ON_ERROR_STOP=1 -f osai/sync/install.sql
```

If a temporary login is in use, pass `-c 'SET ROLE owner_name'` before
`-f` in each psql invocation, replacing `owner_name` with the verified
durable role. Preserve its ownership of the database and application objects.

Set passwords for only the two new SQL-created roles using psql
`\password role_name` over verified TLS. Supply password values from
restricted files or a prompt, away from shell arguments, SQL history and logs.
Drop the temporary setup credential by its exact provider role ID, verify its
absence, and confirm the two scoped logins still work. For PlanetScale’s
[SQL-created role login syntax](https://planetscale.com/docs/postgres/connecting/roles#creating-roles-via-create-role), use `osai_cf_app.<branch-id>` and `osai_cf_import.<branch-id>` on connections.
The role identifiers inside SQL remain `osai_cf_app` and `osai_cf_import`.
Expect `SELECT current_database(), current_user` to return the exact database
and unsuffixed role appropriate to the client. Before releasing, verify this
over the actual endpoint with both restricted roles and test the connection
limit, HNSW index, importer, profile locking and a real Worker query.

Give the Worker a credential-free
`PG_URL=postgresql://<direct-dns-host>:5432/osai_cloudflare`, the provider
connection username in `PGUSER`, and a separate `PGPASSWORD` secret. The
importer uses its own username and password file. Verified TLS and the
provisioned account and branch are release requirements.

On a shared cluster, separate logical databases must each restrict `CONNECT`
and grant only their own roles access. A database granting `CONNECT` to
`PUBLIC` also grants it to newly created roles. Check cross-database login
denials before calling the workloads isolated. The Forum bootstrap changes
only its own database grants and leaves access policy for existing databases
to their owners.
