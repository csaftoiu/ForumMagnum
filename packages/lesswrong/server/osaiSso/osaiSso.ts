/**
 * OSAI Defense single sign-on. The chat (Mattermost) is the only identity
 * provider; this forum is a confidential OAuth client of it. Accounts are keyed
 * by the immutable Mattermost user id (services.osai.id), never by email.
 * Contract: osai/SSO-CONTRACT.md in csaftoiu/mattermost.
 */
import crypto from "crypto";
import { Users } from "@/server/collections/users/collection";
import { createUser, updateUser } from "@/server/collections/users/mutations";
import { createAdminContext, createAnonymousContext } from "@/server/vulcan-lib/createContexts";
import { invalidateLoginTokensFor } from "@/server/vulcan-lib/apollo-server/authentication";
import { getSqlClientOrThrow } from "@/server/sql/sqlClient";
import { endForumGrant, parseForumGrant, pruneForumGrants, syncForumGrantAccount, type ActiveForumGrant } from "./forumGrants";
import type { ForumTypeString } from "@/lib/instanceSettings";

export function isDirectOsaiOAuthEnabled(): boolean {
  return process.env.OSAI_SSO_DIRECT_OAUTH === "true";
}

export function isOsaiSsoV3Enabled() {
  return process.env.OSAI_SSO_V3 === "true" && !!process.env.OSAI_AUTH_URL;
}

function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`OSAI SSO: environment variable ${name} is not set`);
  }
  return value;
}

function origin(url: string): string {
  return new URL(url).origin;
}

export function getOsaiSsoConfig() {
  return {
    clientId: requiredEnv("OSAI_SSO_CLIENT_ID"),
    clientSecret: requiredEnv("OSAI_SSO_CLIENT_SECRET"),
    adminMmId: requiredEnv("OSAI_ADMIN_MM_ID"),
    authUrl: process.env.OSAI_AUTH_URL ? origin(process.env.OSAI_AUTH_URL) : null,
    chatUrl: origin(requiredEnv("OSAI_CHAT_URL")),
    chatBackendUrl: requiredEnv("OSAI_CHAT_BACKEND_URL").replace(/\/+$/, ""),
    forumUrl: origin(requiredEnv("OSAI_FORUM_URL")),
    wwwUrl: origin(requiredEnv("OSAI_WWW_URL")),
    // Optional fourth site (Rocket.Chat): accepted as a return target once set.
    rocketUrl: process.env.OSAI_ROCKET_URL ? origin(process.env.OSAI_ROCKET_URL) : null,
  };
}
type OsaiSsoConfig = ReturnType<typeof getOsaiSsoConfig>;

// The pending sign-in ({state, PKCE verifier, return URL}) lives in a short
// encrypted cookie, so no server-side store is needed.
export const PENDING_COOKIE = "osai_sso_pending";
export const PENDING_COOKIE_PATH = "/auth/osai";
export const PENDING_MAX_AGE_SECONDS = 600;

interface PendingSignIn {
  state: string;
  verifier: string;
  returnUrl: string;
  createdAt: number;
  browserHint?: string;
}

function cookieKey(config: OsaiSsoConfig): Buffer {
  return Buffer.from(crypto.hkdfSync("sha256", config.clientSecret, "osai-forum", "pending-sign-in-cookie", 32));
}

export function sealPending(pending: PendingSignIn, config: OsaiSsoConfig): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", cookieKey(config), iv);
  const body = Buffer.concat([cipher.update(JSON.stringify(pending), "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64url");
}

export function unsealPending(sealed: string | undefined, config: OsaiSsoConfig): PendingSignIn | null {
  if (!sealed) return null;
  try {
    const raw = Buffer.from(sealed, "base64url");
    const decipher = crypto.createDecipheriv("aes-256-gcm", cookieKey(config), raw.subarray(0, 12));
    decipher.setAuthTag(raw.subarray(12, 28));
    const json = Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8");
    const pending = JSON.parse(json) as PendingSignIn;
    if (Date.now() - pending.createdAt > PENDING_MAX_AGE_SECONDS * 1000) return null;
    return pending;
  } catch {
    return null;
  }
}

export function newPendingSignIn(returnUrl: string, browserHint?: string) {
  const state = crypto.randomBytes(32).toString("base64url");
  const verifier = crypto.randomBytes(48).toString("base64url");
  const challenge = crypto.createHash("sha256").update(verifier).digest("base64url");
  return {
    pending: { state, verifier, returnUrl, createdAt: Date.now(), ...(browserHint && { browserHint }) },
    challenge,
  };
}

export function constantTimeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
}

export function callbackUrl(config: OsaiSsoConfig): string {
  return `${config.forumUrl}/auth/osai/callback`;
}

export function authorizeUrl(config: OsaiSsoConfig, state: string, challenge: string, silent = false): string {
  const params = new URLSearchParams({
    response_type: "code",
    client_id: config.clientId,
    redirect_uri: callbackUrl(config),
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
  });
  if (silent) params.set("prompt", "none");
  return `${config.chatUrl}/oauth/authorize?${params.toString()}`;
}

export function signupUrl(config: OsaiSsoConfig, authorize: string): string {
  const authorizePage = new URL(authorize);
  const target = new URL("/signup_user_complete", config.chatUrl);
  target.searchParams.set("redirect_to", authorizePage.pathname + authorizePage.search);
  return target.href;
}

export interface OsaiProfile {
  mmUserId: string;
  username: string;
  displayName: string;
  active: boolean;
}

interface MattermostMe {
  id: string;
  username: string;
  nickname?: string;
  delete_at: number;
}

/** The chat nickname, else the username (same rule on all three sites). */
function displayNameOf(me: MattermostMe): string {
  return (me.nickname ?? "").trim() || me.username;
}

/**
 * Exchange the code, read who signed in, then revoke the chat token at once:
 * Mattermost tokens are not scoped, so the forum must not keep one.
 */
export async function fetchProfileWithCode(code: string, verifier: string, config: OsaiSsoConfig, grantState?: string) {
  const tokenResponse = await fetch(`${config.chatBackendUrl}/oauth/access_token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: callbackUrl(config),
      client_id: config.clientId,
      client_secret: config.clientSecret,
      code_verifier: verifier,
    }),
  });
  if (!tokenResponse.ok) {
    throw new Error(`OSAI SSO: token exchange failed with HTTP ${tokenResponse.status}`);
  }
  const { access_token: accessToken } = await tokenResponse.json() as { access_token?: string };
  if (!accessToken) {
    throw new Error("OSAI SSO: token response had no access token");
  }
  const auth = { Authorization: `Bearer ${accessToken}` };
  const revokeToken = async () => {
    const logout = await fetch(`${config.chatBackendUrl}/api/v4/users/logout`, { method: "POST", headers: auth })
      .catch((e) => e as Error);
    if (logout instanceof Error || !logout.ok) {
      // eslint-disable-next-line no-console
      console.error("OSAI SSO: could not revoke the chat token after sign-in");
    }
  };

  let profile: OsaiProfile;
  let grant: ActiveForumGrant | undefined;
  let revocation: Promise<void> | undefined;
  try {
    const meResponse = await fetch(`${config.chatBackendUrl}/api/v4/users/me`, { headers: auth });
    if (!meResponse.ok) {
      throw new Error(`OSAI SSO: /users/me failed with HTTP ${meResponse.status}`);
    }
    const me = await meResponse.json() as MattermostMe;
    if (!me.id || !me.username) {
      throw new Error("OSAI SSO: /users/me returned no id or username");
    }
    profile = { mmUserId: me.id, username: me.username, displayName: displayNameOf(me), active: me.delete_at === 0 };
    // Grant verification uses the provider browser session. This cleanup only
    // revokes the distinct OAuth bearer used to read the profile.
    revocation = revokeToken();
    if (grantState && profile.active) {
      grant = await fetchForumGrant(grantState, profile.mmUserId, config);
    }
  } finally {
    await (revocation ?? revokeToken());
  }
  if (grant && grant.expiresAt.getTime() <= Date.now()) {
    throw new Error("OSAI session expiry has passed");
  }
  return { profile, grant };
}

export async function fetchForumGrant(state: string, mmUserId: string, config: OsaiSsoConfig) {
  const basic = Buffer.from(`${config.clientId}:${config.clientSecret}`).toString("base64");
  const url = new URL(`${config.chatBackendUrl}/plugins/org.osaidefense.sso/api/v1/grant`);
  url.searchParams.set("state", state);
  const response = await fetch(url, {
    headers: { Authorization: `Basic ${basic}`, Accept: "application/json" },
    redirect: "error",
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error("Cannot verify the shared OSAI session");
  const result = await response.json() as { grant: unknown; mm_user_id: unknown; expires_at: number };
  const grant = parseForumGrant(result.grant, result.mm_user_id);
  if (grant.mmUserId !== mmUserId) throw new Error("OSAI session account mismatch");
  if (!Number.isSafeInteger(result.expires_at) || result.expires_at <= Date.now() || result.expires_at > 8.64e15) {
    throw new Error("OSAI session expiry has passed or is unknown");
  }
  return { ...grant, expiresAt: new Date(result.expires_at) };
}

async function findByMmId(mmUserId: string): Promise<DbUser | null> {
  return await Users.findOne({ "services.osai.id": mmUserId });
}

async function assertUsernameFree(username: string, exceptUserId: string | null) {
  const holder = await Users.findOne({ username });
  if (holder && holder._id !== exceptUserId) {
    throw new Error(`OSAI SSO: username "${username}" already belongs to forum user ${holder._id}`);
  }
}

/** Overwrite local username, display name and admin flag from the chat. */
async function syncUser(user: DbUser, profile: OsaiProfile, config: OsaiSsoConfig, forumType: ForumTypeString): Promise<DbUser> {
  const isAdmin = profile.mmUserId === config.adminMmId;
  const data: Partial<DbUser> = {};
  if (user.username !== profile.username) {
    await assertUsernameFree(profile.username, user._id);
    data.username = profile.username;
  }
  if (user.displayName !== profile.displayName) data.displayName = profile.displayName;
  if (!!user.isAdmin !== isAdmin) data.isAdmin = isAdmin;
  if (Object.keys(data).length === 0) return user;
  // Server-side write on the chat's authority: users cannot rename themselves
  // here, so the self-service rename rate limit does not apply.
  return await updateUser({ selector: { _id: user._id }, data }, createAdminContext({ forumType }));
}

/**
 * Find the forum account bound to this chat id, or create one. Legacy forum
 * accounts are bound only by an explicit admin step that writes
 * services.osai.id; nothing here matches on email or username.
 */
export async function upsertUserFromProfile(profile: OsaiProfile, config: OsaiSsoConfig, forumType: ForumTypeString): Promise<DbUser> {
  const existing = await findByMmId(profile.mmUserId);
  if (existing) {
    return await syncUser(existing, profile, config, forumType);
  }
  try {
    await assertUsernameFree(profile.username, null);
    return await createUser({
      data: {
        username: profile.username,
        displayName: profile.displayName,
        isAdmin: profile.mmUserId === config.adminMmId,
        services: { osai: { id: profile.mmUserId } },
      } as AnyBecauseTodo,
    }, createAnonymousContext({ forumType }));
  } catch (error) {
    // Another replica may have created this identity since our first read.
    const concurrentUser = await findByMmId(profile.mmUserId);
    if (!concurrentUser) throw error;
    return await syncUser(concurrentUser, profile, config, forumType);
  }
}

let profileCursor = 0;

/** Pull name/active changes from the chat and apply them to known accounts. */
async function pullProfiles(forumType: ForumTypeString, config: OsaiSsoConfig, cursor: number) {
  const basic = Buffer.from(`${config.clientId}:${config.clientSecret}`).toString("base64");
  const response = await fetch(
    `${config.chatBackendUrl}/plugins/org.osaidefense.sso/api/v1/profiles?since=${cursor}`,
    { headers: { Authorization: `Basic ${basic}`, Accept: "application/json" }, signal: AbortSignal.timeout(15_000) },
  );
  if (!response.ok) {
    throw new Error(`OSAI SSO: profile sync failed with HTTP ${response.status}`);
  }
  const body = await response.json() as {
    cursor: number;
    users: Array<{ mm_user_id: string; username: string; display_name: string; active: boolean }>;
    ended_sessions?: Array<{ grant: string; mm_user_id: string; at: number }>;
  };
  const v3 = isOsaiSsoV3Enabled();
  if (v3) {
    if (!Array.isArray(body.ended_sessions)) throw new Error("OSAI session revocation feed is unavailable");
    for (const event of body.ended_sessions) {
      if (!Number.isSafeInteger(event.at) || event.at <= 0 || event.at > 8.64e15) {
        throw new Error("Invalid OSAI session revocation timestamp");
      }
      await endForumGrant(parseForumGrant(event.grant, event.mm_user_id), new Date(event.at));
    }
    await pruneForumGrants();
  }
  let applied = 0;
  for (const entry of body.users) {
    const user = await findByMmId(entry.mm_user_id);
    if (!user) continue;
    const profile: OsaiProfile = {
      mmUserId: entry.mm_user_id,
      username: entry.username,
      displayName: entry.display_name,
      active: entry.active,
    };
    if (v3) {
      await syncForumGrantAccount(user._id, profile.active);
    } else if (!profile.active) {
      await invalidateLoginTokensFor(user._id);
    }
    try {
      await syncUser(user, profile, config, forumType);
      applied++;
    } catch (e) {
      // eslint-disable-next-line no-console
      console.error(`OSAI SSO: profile sync skipped forum user ${user._id}: ${(e as Error).message}`);
    }
  }
  return { applied, cursor: body.cursor };
}

/** Warm replicas share one poll and checkpoint. A sleeping forum runs no timer. */
export async function syncProfilesFromChat(forumType: ForumTypeString, config: OsaiSsoConfig) {
  if (!isDirectOsaiOAuthEnabled() && !isOsaiSsoV3Enabled()) {
    const result = await pullProfiles(forumType, config, profileCursor);
    profileCursor = result.cursor;
    return result;
  }

  const result = await getSqlClientOrThrow().tx(async (tx) => {
    const { locked } = await tx.one<{ locked: boolean }>(`
      SELECT pg_try_advisory_xact_lock(hashtext('forummagnum'), hashtext('osai-profile-sync')) AS locked
    `);
    if (!locked) return null;

    const state = await tx.one<{ cursor: string, due: boolean }>(`
      SELECT cursor::text AS cursor, "lastPolledAt" <= now() - interval '1 minute' AS due
      FROM "OsaiProfileSyncState" WHERE singleton
    `);
    if (!state.due) return null;
    await tx.none('UPDATE "OsaiProfileSyncState" SET "lastPolledAt" = now() WHERE singleton');
    let profiles;
    try {
      profiles = await pullProfiles(forumType, config, Number(state.cursor));
    } catch (error) {
      // Checkpoint only a completed poll, but throttle provider retries as well.
      return { error };
    }
    await tx.none('UPDATE "OsaiProfileSyncState" SET cursor = $1 WHERE singleton', [profiles.cursor]);
    return profiles;
  });
  if (result && "error" in result) throw result.error;
  return result;
}
