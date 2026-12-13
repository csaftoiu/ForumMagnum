export const SHARED_OSAI_HINT = "osai_s";
export const FORUM_OSAI_HINT = "__Host-osai_forum_hint";
export const FORUM_OSAI_ATTEMPT = "__Host-osai_forum_attempt";
export const FORUM_OSAI_DOCUMENT = "X-Osai-Forum-Document";
export const FORUM_OSAI_SESSION_SECONDS = 7 * 24 * 60 * 60;
export const FORUM_LOGIN_COOKIES = ["loginToken", "meteor_login_token", "connect.sid"];

export const forumOsaiCookie = { path: "/", httpOnly: true, secure: true, sameSite: "lax" } as const;

export function osaiCookieValue(cookieHeader: string | null, name: string) {
  return cookieHeader?.split(";").map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`))?.slice(name.length + 1);
}

export function sharedOsaiHint(raw: string | undefined) {
  return raw && /^[A-Za-z0-9_-]{16,128}$/.test(raw) ? raw : undefined;
}

export function forumSessionDestination(origin: string, route: "login" | "logout", returnTo: string) {
  const target = new URL(`/auth/osai/${route}`, origin);
  target.searchParams.set("return", returnTo);
  return target.href;
}
