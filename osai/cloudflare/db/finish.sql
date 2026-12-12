CREATE UNIQUE INDEX "idx_Users_services_osai_id" ON "Users" ((services->'osai'->>'id'))
  WHERE services->'osai'->>'id' IS NOT NULL;

GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO osai_cf_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO osai_cf_app;

-- Replicas coordinate profile polling through this row, independent of content imports.
CREATE TABLE IF NOT EXISTS "OsaiProfileSyncState" (
  singleton BOOLEAN PRIMARY KEY CHECK (singleton),
  cursor BIGINT NOT NULL,
  "lastPolledAt" TIMESTAMPTZ NOT NULL
);
INSERT INTO "OsaiProfileSyncState" VALUES (TRUE, 0, '-infinity')
  ON CONFLICT (singleton) DO NOTHING;
GRANT SELECT, UPDATE ON "OsaiProfileSyncState" TO osai_cf_app;

-- Match PgStorage.ts. The migration history belongs to the maintenance role.
CREATE TABLE migration_log (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  hash TEXT NOT NULL,
  start_time TIMESTAMPTZ NOT NULL,
  end_time TIMESTAMPTZ NOT NULL,
  unlog_time TIMESTAMPTZ
);
CREATE INDEX idx_migration_log_name ON migration_log (name);
