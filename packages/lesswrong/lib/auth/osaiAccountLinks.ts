import { sanitizeLoginReturnTo } from "./loginNotices.ts";
import { validateReturnUrl, type OsaiReturnOrigins } from "./osaiReturn.ts";
import { forumSessionDestination } from "./osaiForumSession.ts";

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
  v3 = false,
) {
  return accountUrl(action, validateReturnUrl(returnTo, origins), authOrigin, v3 ? origins.forumUrl : undefined);
}

function accountUrl(action: keyof typeof sharedAccountPaths, returnTo: string, authOrigin: string, forumOrigin?: string) {
  const target = new URL(sharedAccountPaths[action], authOrigin);
  if (action !== "account") {
    const signIn = action === "signin" || action === "signup";
    const destination = forumOrigin && signIn && new URL(returnTo).origin === forumOrigin
      ? forumSessionDestination(forumOrigin, "login", returnTo)
      : returnTo;
    target.searchParams.set("return", destination);
  }
  return target.href;
}

export function forumLoginReturnTo(raw: string | undefined) {
  const path = sanitizeLoginReturnTo(raw);
  return /^\/(?:login|logout|auth\/osai)(?:[/?#]|$)/i.test(path) ? "/" : path;
}

/** Local account destinations for the Zapto forum; also used by legacy-link redirects. */
export function zaptoAccountHref(action: keyof typeof sharedAccountPaths, returnTo?: string) {
  if (action === "signout") return "/logout";
  if (action === "account") return "/account?tab=settings-account";
  const params = new URLSearchParams({ returnTo: forumLoginReturnTo(returnTo) });
  if (action === "signup") params.set("signup", "true");
  return `/login?${params}`;
}

/** Forum links into the shared OSAI Defense account (the chat owns sign-in). */
export interface ForumSharedAuthOrigins {
  authOrigin: string;
  forumOrigin: string;
  websiteOrigin?: string;
  mattermostOrigin?: string;
  rocketOrigin?: string;
}

export function osaiAccountHref(to: keyof typeof sharedAccountPaths, returnTo?: string, canonical?: ForumSharedAuthOrigins) {
  if (canonical && URL.canParse(returnTo ?? "/", canonical.forumOrigin)) {
    const target = new URL(returnTo ?? "/", canonical.forumOrigin);
    if (target.origin === canonical.forumOrigin) {
      return accountUrl(to, target.href, canonical.authOrigin, canonical.forumOrigin);
    }
  }
  const params = new URLSearchParams({ to });
  if (returnTo) params.set("return", returnTo);
  return `/auth/osai/go?${params.toString()}`;
}

/** Sign in after a forum action that is available only to members. */
export function goToOsaiSignIn() {
  const { pathname, search, hash } = window.location;
  const authOrigin = document.querySelector<HTMLElement>("[data-osai-auth-origin]")?.dataset.osaiAuthOrigin;
  window.location.assign(osaiAccountHref(
    "signin", pathname + search + hash, authOrigin ? { authOrigin, forumOrigin: window.location.origin } : undefined,
  ));
}

/**
 * Link props that send the user to the chat for `to` and back to this exact
 * page. The server render cannot know the #hash; an inline script in
 * PageBackgroundWrapper refreshes `return` from window.location at click time.
 */
export function osaiAccountLinkProps(to: "signin" | "signup" | "signout", fallbackReturn: string, canonical?: ForumSharedAuthOrigins, native = false) {
  return {
    href: native ? zaptoAccountHref(to, fallbackReturn) : osaiAccountHref(to, fallbackReturn, canonical),
    "data-osai-account": to,
  };
}
