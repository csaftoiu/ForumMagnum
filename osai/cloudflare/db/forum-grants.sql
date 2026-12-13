-- Apply using the database owner before enabling Forum's v3 session bindings.
CREATE TABLE IF NOT EXISTS "OsaiForumGrants" (
  "grantId" TEXT PRIMARY KEY,
  "mmUserId" TEXT NOT NULL,
  "tokenHashes" TEXT[] NOT NULL DEFAULT '{}',
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "endedAt" TIMESTAMPTZ
);
GRANT SELECT, INSERT, UPDATE, DELETE ON "OsaiForumGrants" TO osai_cf_app;
