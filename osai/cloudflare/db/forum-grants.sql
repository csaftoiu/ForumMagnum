-- Apply using the database owner before enabling Forum's v3 session bindings.
CREATE TABLE IF NOT EXISTS "OsaiForumGrants" (
  "grantId" TEXT PRIMARY KEY,
  "mmUserId" TEXT NOT NULL,
  "tokenHashes" TEXT[] NOT NULL DEFAULT '{}',
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "endedAt" TIMESTAMPTZ
);
ALTER TABLE "OsaiForumGrants" ADD COLUMN IF NOT EXISTS "expiresAt" TIMESTAMPTZ;
CREATE INDEX IF NOT EXISTS idx_osai_forum_grants_token_hashes
  ON "OsaiForumGrants" USING gin ("tokenHashes");
GRANT SELECT, INSERT, UPDATE, DELETE ON "OsaiForumGrants" TO osai_cf_app;
