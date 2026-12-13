import { NextRequest, NextResponse } from "next/server";
import { FORUM_LOGIN_COOKIES, FORUM_OSAI_HINT, forumOsaiCookie } from "@/lib/auth/osaiForumSession";
import { hashLoginToken } from "@/server/loginTokens";
import { invalidateLoginToken } from "@/server/vulcan-lib/apollo-server/authentication";
import { PENDING_COOKIE, PENDING_COOKIE_PATH } from "./osaiSso";

export async function endOsaiForumSession(request: NextRequest, returnUrl: string) {
  for (const cookieName of FORUM_LOGIN_COOKIES.slice(0, 2)) {
    const loginToken = request.cookies.get(cookieName)?.value;
    if (loginToken) {
      await invalidateLoginToken(hashLoginToken(loginToken));
    }
  }

  const response = NextResponse.redirect(returnUrl);
  response.headers.set("Cache-Control", "no-store");
  // Next omits Max-Age=0 when serializing response cookies.
  const expires = new Date(0);
  for (const cookieName of FORUM_LOGIN_COOKIES) {
    if (request.cookies.has(cookieName)) {
      response.cookies.set(cookieName, "", { path: "/", expires });
    }
  }
  // /logout does not receive cookies scoped to /auth/osai.
  response.cookies.set(PENDING_COOKIE, "", {
    path: PENDING_COOKIE_PATH, expires, httpOnly: true, secure: true, sameSite: "lax",
  });
  response.cookies.set(FORUM_OSAI_HINT, "", { ...forumOsaiCookie, expires });
  return response;
}
