import { randomId } from "@/lib/random";
import { getSqlClientOrThrow } from "@/server/sql/sqlClient";

const grantPattern = /^[A-Za-z0-9_-]{22}$/;

interface ForumGrant {
  grant: string;
  mmUserId: string;
}

export interface ActiveForumGrant extends ForumGrant {
  expiresAt: Date;
}

export function parseForumGrant(grant: unknown, mmUserId: unknown): ForumGrant {
  if (typeof grant !== "string" || !grantPattern.test(grant) ||
      typeof mmUserId !== "string" || !/^[a-z0-9]{26}$/.test(mmUserId)) {
    throw new Error("Invalid OSAI session grant");
  }
  return { grant, mmUserId };
}

/** The same grant row serializes login with revocation, including revoke-before-login. */
export async function insertForumGrantToken(userId: string, hashedToken: string, { grant, mmUserId, expiresAt }: ActiveForumGrant) {
  await getSqlClientOrThrow().tx(async (tx) => {
    const active = await tx.oneOrNone(`
      SELECT _id FROM "Users" WHERE _id = $1 AND services->'osai'->>'id' = $2
        AND services->'osai'->'active' IS DISTINCT FROM 'false'::jsonb
      FOR SHARE
    `, [userId, mmUserId]);
    if (!active) throw new Error("OSAI account is inactive");

    const bound = await tx.oneOrNone(`
      INSERT INTO "OsaiForumGrants" AS f ("grantId", "mmUserId", "tokenHashes", "expiresAt")
      SELECT $1, $2, ARRAY[$3]::text[], $4::timestamptz WHERE $4::timestamptz > now()
      ON CONFLICT ("grantId") DO UPDATE
        SET "tokenHashes" = array_append(f."tokenHashes", $3), "updatedAt" = now(),
            "expiresAt" = greatest(f."expiresAt", excluded."expiresAt")
        WHERE f."endedAt" IS NULL AND f."mmUserId" = $2
      RETURNING "grantId"
    `, [grant, mmUserId, hashedToken, expiresAt]);
    if (!bound) throw new Error("OSAI session has ended");

    await tx.none(`
      INSERT INTO "LoginTokens" (_id, "userId", "hashedToken", "createdAt")
      VALUES ($1, $2, $3, now())
    `, [randomId(), userId, hashedToken]);
  });
}

export async function endForumGrant({ grant, mmUserId }: ForumGrant, endedAt: Date) {
  await getSqlClientOrThrow().tx(async (tx) => {
    const { tokenHashes } = await tx.one<{ tokenHashes: string[] }>(`
      INSERT INTO "OsaiForumGrants" AS f ("grantId", "mmUserId", "endedAt")
      VALUES ($1, $2, $3)
      ON CONFLICT ("grantId") DO UPDATE
        SET "endedAt" = least(f."endedAt", $3), "updatedAt" = now()
        WHERE f."mmUserId" = $2
      RETURNING "tokenHashes"
    `, [grant, mmUserId, endedAt]);
    if (tokenHashes.length) {
      await tx.none(`
        UPDATE "LoginTokens" SET "loggedOutAt" = $2
        WHERE "hashedToken" = ANY($1::text[]) AND "loggedOutAt" IS NULL
      `, [tokenHashes, endedAt]);
    }
  });
}

export async function syncForumGrantAccount(userId: string, active: boolean) {
  await getSqlClientOrThrow().tx(async (tx) => {
    await tx.none(`
      UPDATE "Users" SET services = jsonb_set(services, '{osai,active}', to_jsonb($2::boolean))
      WHERE _id = $1 AND services->'osai'->'active' IS DISTINCT FROM to_jsonb($2::boolean)
    `, [userId, active]);
    if (!active) {
      // Hold the user row lock even if a repeated inactive event did not update it.
      await tx.one(`SELECT _id FROM "Users" WHERE _id = $1 FOR UPDATE`, [userId]);
      await tx.none(`
        UPDATE "LoginTokens" SET "loggedOutAt" = now() WHERE "userId" = $1 AND "loggedOutAt" IS NULL
      `, [userId]);
    }
  });
}

export async function pruneForumGrants() {
  // Longer than any bound Forum token and the provider's ten-minute pending grant.
  await getSqlClientOrThrow().none(`DELETE FROM "OsaiForumGrants" WHERE "updatedAt" < now() - interval '8 days'`);
}
