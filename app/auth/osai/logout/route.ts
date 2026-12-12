import { connection, NextRequest, NextResponse } from "next/server";
import { hashLoginToken } from "@/server/loginTokens";
import { invalidateLoginToken } from "@/server/vulcan-lib/apollo-server/authentication";
import { getOsaiSsoConfig, PENDING_COOKIE, PENDING_COOKIE_PATH, validateReturnUrl } from "@/server/osaiSso/osaiSso";

const loginTokenCookieNames = ["meteor_login_token", "loginToken"];

/** One hop of the sign-out-everywhere trip: end this forum's session, go on to `return`. */
export async function GET(request: NextRequest) {
  await connection(); // per-request only: never prerendered at build time
  const config = getOsaiSsoConfig();
  const returnUrl = validateReturnUrl(request.nextUrl.searchParams.get("return"), config);

  for (const cookieName of loginTokenCookieNames) {
    const loginToken = request.cookies.get(cookieName)?.value;
    if (loginToken) {
      await invalidateLoginToken(hashLoginToken(loginToken));
    }
  }

  const response = NextResponse.redirect(returnUrl);
  response.headers.set("Cache-Control", "no-store");
  for (const cookieName of [...loginTokenCookieNames, "connect.sid"]) {
    if (request.cookies.has(cookieName)) {
      response.cookies.set(cookieName, "", { path: "/", maxAge: 0 });
    }
  }
  // A sign-in abandoned part-way leaves this; it is scoped to /auth/osai.
  if (request.cookies.has(PENDING_COOKIE)) {
    response.cookies.set(PENDING_COOKIE, "", { path: PENDING_COOKIE_PATH, maxAge: 0 });
  }
  return response;
}
