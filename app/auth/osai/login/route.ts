import { validateReturnUrl } from "@/lib/auth/osaiReturn";
import { connection, NextRequest, NextResponse } from "next/server";
import {
  authorizeUrl, getOsaiSsoConfig, newPendingSignIn, PENDING_COOKIE, PENDING_COOKIE_PATH,
  PENDING_MAX_AGE_SECONDS, sealPending, signupUrl, isDirectOsaiOAuthEnabled,
} from "@/server/osaiSso/osaiSso";

/** Start a sign-in at the chat (the identity provider), then come back to `return`. */
export async function GET(request: NextRequest) {
  await connection(); // per-request only: never prerendered at build time
  const config = getOsaiSsoConfig();
  const returnUrl = validateReturnUrl(request.nextUrl.searchParams.get("return"), config);
  const { pending, challenge } = newPendingSignIn(returnUrl);

  const authorize = authorizeUrl(config, pending.state, challenge);
  const target = isDirectOsaiOAuthEnabled() && request.nextUrl.searchParams.get("signup") === "1"
    ? signupUrl(config, authorize)
    : authorize;
  const response = NextResponse.redirect(target);
  response.headers.set("Cache-Control", "no-store");
  response.cookies.set(PENDING_COOKIE, sealPending(pending, config), {
    path: PENDING_COOKIE_PATH,
    maxAge: PENDING_MAX_AGE_SECONDS,
    httpOnly: true,
    secure: true,
    sameSite: "lax",
  });
  return response;
}
