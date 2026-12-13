import { sanitizeLoginReturnTo } from "./loginNotices.ts";
import { validateReturnUrl, type OsaiReturnOrigins } from "./osaiReturn.ts";

const sharedAccountPaths = {
  signin: "/sso/signin",
  signup: "/sso/signup",
  signout: "/sso/signout",
  account: "/sso/account",
} as const;

export function osaiAccountAction(raw: string | null): keyof typeof sharedAccountPaths | null {
  return raw && Object.hasOwn(sharedAccountPaths, raw) ? raw as keyof typeof sharedAccountPaths : null;
}

export function sharedOsaiAccountUrl(
  action: keyof typeof sharedAccountPaths,
  returnTo: string | null,
  authOrigin: string,
  origins: OsaiReturnOrigins,
) {
  const target = new URL(sharedAccountPaths[action], authOrigin);
  if (action !== "account") target.searchParams.set("return", validateReturnUrl(returnTo, origins));
  return target.href;
}

export function forumLoginReturnTo(raw: string | undefined) {
  const path = sanitizeLoginReturnTo(raw);
  return /^\/login(?:[/?#]|$)/i.test(path) ? "/" : path;
}

/** Forum links into the shared OSAI Defense account (the chat owns sign-in). */
export function osaiAccountHref(to: keyof typeof sharedAccountPaths, returnTo?: string) {
  const params = new URLSearchParams({ to });
  if (returnTo) params.set("return", returnTo);
  return `/auth/osai/go?${params.toString()}`;
}

/** Sign in after a forum action that is available only to members. */
export function goToOsaiSignIn() {
  const { pathname, search, hash } = window.location;
  window.location.assign(osaiAccountHref("signin", pathname + search + hash));
}

/**
 * Link props that send the user to the chat for `to` and back to this exact
 * page. The server render cannot know the #hash; an inline script in
 * PageBackgroundWrapper refreshes `return` from window.location at click time.
 */
export function osaiAccountLinkProps(to: "signin" | "signup" | "signout", fallbackReturn: string) {
  return {
    href: osaiAccountHref(to, fallbackReturn),
    "data-osai-account": to,
  };
}
