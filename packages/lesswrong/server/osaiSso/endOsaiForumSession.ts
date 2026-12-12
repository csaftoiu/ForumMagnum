import { NextRequest, NextResponse } from "next/server";
import { hashLoginToken } from "@/server/loginTokens";
import { invalidateLoginToken } from "@/server/vulcan-lib/apollo-server/authentication";
import { PENDING_COOKIE, PENDING_COOKIE_PATH } from "./osaiSso";

const loginTokenCookieNames = ["meteor_login_token", "loginToken"];

export async function endOsaiForumSession(request: NextRequest, returnUrl: string) {
  for (const cookieName of loginTokenCookieNames) {
    const loginToken = request.cookies.get(cookieName)?.value;
    if (loginToken) {
      await invalidateLoginToken(hashLoginToken(loginToken));
    }
  }

  const response = NextResponse.redirect(returnUrl);
  response.headers.set("Cache-Control", "no-store");
  // Next omits Max-Age=0 when serializing response cookies.
  const expires = new Date(0);
  for (const cookieName of [...loginTokenCookieNames, "connect.sid"]) {
    if (request.cookies.has(cookieName)) {
      response.cookies.set(cookieName, "", { path: "/", expires });
    }
  }
  // /logout does not receive cookies scoped to /auth/osai.
  response.cookies.set(PENDING_COOKIE, "", {
    path: PENDING_COOKIE_PATH, expires, httpOnly: true, secure: true, sameSite: "lax",
  });
  return response;
}
