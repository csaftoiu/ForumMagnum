BEGIN;
SELECT pg_advisory_xact_lock(148223521, 15);
DO $$
BEGIN
  IF current_database() <> 'osai_cloudflare'
     OR current_user <> (
       SELECT pg_catalog.pg_get_userbyid(datdba)
       FROM pg_catalog.pg_database WHERE datname = current_database()
     )
     OR pg_catalog.to_regclass('public."Users"') IS NOT NULL THEN
    RAISE EXCEPTION 'Expected the durable owner of a fresh isolated osai_cloudflare database';
  END IF;
  IF current_setting('max_connections')::integer
     - current_setting('superuser_reserved_connections')::integer
     - COALESCE(current_setting('reserved_connections', true)::integer, 0) < 16 THEN
    RAISE EXCEPTION 'Expected at least 16 unreserved PostgreSQL connections';
  END IF;
  IF EXISTS (
    SELECT 1
    FROM unnest(ARRAY['btree_gin', 'cube', 'earthdistance', 'intarray', 'pg_trgm', 'vector']) AS required(name)
    WHERE NOT EXISTS (
      SELECT 1 FROM pg_catalog.pg_extension e
      JOIN pg_catalog.pg_namespace n ON n.oid = e.extnamespace
      WHERE e.extname = required.name AND n.nspname = 'public'
    )
  ) THEN
    RAISE EXCEPTION 'Install btree_gin, cube, earthdistance, intarray, pg_trgm and vector in public before bootstrap';
  END IF;
END $$;

CREATE ROLE osai_cf_app LOGIN CONNECTION LIMIT 12;
CREATE ROLE osai_cf_import LOGIN CONNECTION LIMIT 1;
REVOKE ALL ON DATABASE osai_cloudflare FROM PUBLIC;
GRANT CONNECT ON DATABASE osai_cloudflare TO osai_cf_app, osai_cf_import;
REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO osai_cf_app, osai_cf_import;

-- The managed database administrator owns the schema and performs migrations.
SET LOCAL search_path = public, pg_catalog;
