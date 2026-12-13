import { LWEvents } from "@/server/collections/lwevents/collection";
import { getSqlClientOrThrow } from "@/server/sql/sqlClient";

// Failed logins are kept as LWEvents, so every serverless instance sees the
// same count. The (name, createdAt) index keeps the lookup cheap.
const FAILED_LOGIN_EVENT = "failedLogin";
const WINDOW_MINUTES = 15;
const MAX_FAILURES = 10;

/** Throws when an IP or a username has failed too many logins recently. */
export async function assertLoginNotThrottled(username: string, ip: string | undefined): Promise<void> {
  const db = getSqlClientOrThrow("read");
  const { count } = await db.one<{ count: number }>(`
    SELECT COUNT(*)::INT AS count
    FROM "LWEvents"
    WHERE "name" = $1
      AND "createdAt" > NOW() - ($2 || ' minutes')::INTERVAL
      AND ("properties"->>'username' = $3 OR ($4::TEXT IS NOT NULL AND "properties"->>'ip' = $4))
  `, [FAILED_LOGIN_EVENT, String(WINDOW_MINUTES), username.toLowerCase(), ip ?? null]);
  if (count >= MAX_FAILURES) {
    throw new Error(`Too many failed login attempts. Try again in ${WINDOW_MINUTES} minutes, or reset your password.`);
  }
}

export async function recordFailedLogin(username: string, ip: string | undefined): Promise<void> {
  await LWEvents.rawInsert({
    name: FAILED_LOGIN_EVENT,
    createdAt: new Date(),
    properties: { username: username.toLowerCase(), ip },
    userId: null,
    documentId: null,
    important: false,
    intercom: false,
  });
}
