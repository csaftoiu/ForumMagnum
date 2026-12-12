# Managed PostgreSQL for Cloudflare ForumMagnum

Use a dedicated managed cluster or project and an empty database named
`osai_cloudflare`. The app talks PostgreSQL over verified TLS from its
Cloudflare container. The import job and maintenance client also use the
direct provider endpoint. Keep runtime, importer and administrator credentials
separate. Cloudflare’s [PlanetScale integration](https://developers.cloudflare.com/hyperdrive/planetscale/)
can bill a PlanetScale Postgres database through the Cloudflare account.
Use a provider-authorized PostgreSQL administrator to prepare the database.

## Prepare and bootstrap

Select the direct primary endpoint. For PlanetScale, port 5432 avoids the
automatic PgBouncer pool on 6432. Provider capacity must allow 28 unreserved
PostgreSQL connections. Three app replicas with five each consume at most
15 connections. The app role allows 20 to accommodate a replacing replica,
the importer allows five, and three unreserved connections remain for
operations. Check actual provider pool and connection limits before release.

With a current libpq client, set `PGHOST`, `PGPORT`, `PGDATABASE`, and the
administrator’s `PGUSER` in the environment. Use `PGSSLMODE=verify-full` and
the provider’s CA trust settings. For a public CA and current libpq,
`PGSSLROOTCERT=system` selects the local trust store. Keep the password in an
owner-only password file supplied through `PGPASSFILE`.

On the empty database, have the provider administrator install the six
[required extensions](https://planetscale.com/docs/postgres/extensions) in
`public`. If provider privileges require a separate installation mechanism,
use it before starting the schema transaction.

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

Use the provider’s credential setting mechanism for the two named SQL-created
roles. PlanetScale documents [SQL-created role login syntax](https://planetscale.com/docs/postgres/connecting/roles#creating-roles-via-create-role):
use `osai_cf_app.<branch-id>` and `osai_cf_import.<branch-id>` on connections.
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
