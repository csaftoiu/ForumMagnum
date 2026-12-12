BEGIN;
SELECT pg_advisory_xact_lock(148223521, 15);
DO $$
BEGIN
  IF current_database() <> 'osai_cloudflare'
     OR session_user <> 'postgres'
     OR current_setting('server_version_num')::integer / 10000 <> 15
     OR current_setting('listen_addresses') <> '127.0.0.1'
     OR current_setting('port') <> '15432'
     OR current_setting('max_connections')::integer < 35
     OR pg_catalog.to_regclass('public."Users"') IS NOT NULL THEN
    RAISE EXCEPTION 'Expected a fresh isolated PostgreSQL 15 forum database';
  END IF;
END $$;

CREATE ROLE osai_cf_owner NOLOGIN;
CREATE ROLE osai_cf_app LOGIN CONNECTION LIMIT 20;
CREATE ROLE osai_cf_import LOGIN CONNECTION LIMIT 5;
ALTER DATABASE osai_cloudflare OWNER TO osai_cf_owner;
REVOKE ALL ON DATABASE osai_cloudflare FROM PUBLIC;
GRANT CONNECT ON DATABASE osai_cloudflare TO osai_cf_app, osai_cf_import;
REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO osai_cf_app, osai_cf_import;

-- Install extensions as postgres before switching to the unprivileged schema owner.
SET LOCAL search_path = public, pg_catalog;
CREATE EXTENSION btree_gin;
CREATE EXTENSION earthdistance CASCADE;
CREATE EXTENSION intarray;
CREATE EXTENSION vector;
CREATE EXTENSION pg_trgm;

SET LOCAL ROLE osai_cf_owner;
