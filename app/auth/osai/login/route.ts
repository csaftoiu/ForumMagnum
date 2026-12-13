import { zaptoNativeAuthEnabled } from "@/lib/auth/zaptoNativeAuth";
import { redirectToZaptoAccount } from "@/server/osaiSso/zaptoAccountRedirects";
import { connection, NextRequest, NextResponse } from "next/server";
import { validateReturnUrl } from "@/lib/auth/osaiReturn";
import { FORUM_OSAI_ATTEMPT, FORUM_OSAI_SESSION_SECONDS, forumOsaiCookie, SHARED_OSAI_HINT, sharedOsaiHint } from "@/lib/auth/osaiForumSession";
import { forumLoginReturnTo } from "@/lib/auth/osaiAccountLinks";
import { endOsaiForumSession } from "@/server/osaiSso/endOsaiForumSession";
import {
  authorizeUrl, getOsaiSsoConfig, newPendingSignIn, PENDING_COOKIE, PENDING_COOKIE_PATH,
  PENDING_MAX_AGE_SECONDS, sealPending, signupUrl, isDirectOsaiOAuthEnabled, isOsaiSsoV3Enabled,
} from "@/server/osaiSso/osaiSso";

/** Start a fresh confidential-client OAuth exchange for the Forum. */
export async function GET(request: NextRequest) {
  await connection();
  if (zaptoNativeAuthEnabled("LessWrong")) {
    return redirectToZaptoAccount(request, request.nextUrl.searchParams.get("signup") === "1" ? "signup" : "signin");
  }
  const config = getOsaiSsoConfig();
  const v3 = isOsaiSsoV3Enabled();
  const raw = validateReturnUrl(request.nextUrl.searchParams.get("return"), config);
  const page = new URL(raw);
  const returnUrl = v3 && page.origin === config.forumUrl
    ? new URL(forumLoginReturnTo(page.pathname + page.search + page.hash), config.forumUrl).href
    : raw;
  const hint = v3 ? sharedOsaiHint(request.cookies.get(SHARED_OSAI_HINT)?.value) : undefined;

  if (v3 && !hint) {
    // The provider establishes the hint before returning from an interactive login.
    return endOsaiForumSession(request, returnUrl);
  }

  const { pending, challenge } = newPendingSignIn(returnUrl, hint);
  const authorize = authorizeUrl(config, pending.state, challenge, v3);
  const target = !v3 && isDirectOsaiOAuthEnabled() && request.nextUrl.searchParams.get("signup") === "1"
    ? signupUrl(config, authorize)
    : authorize;
  const response = v3
    ? await endOsaiForumSession(request, target)
    : NextResponse.redirect(target);
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  if (hint) {
    response.cookies.set(FORUM_OSAI_ATTEMPT, hint, { ...forumOsaiCookie, maxAge: FORUM_OSAI_SESSION_SECONDS });
  }
  response.cookies.set(PENDING_COOKIE, sealPending(pending, config), {
    ...forumOsaiCookie,
    path: PENDING_COOKIE_PATH,
    maxAge: PENDING_MAX_AGE_SECONDS,
  });
  return response;
}
