import { connection, NextRequest, NextResponse } from "next/server";
import { getOsaiSsoConfig, useDirectOsaiOAuth, validateReturnUrl } from "@/server/osaiSso/osaiSso";

const chatPaths: Record<string, string> = {
  signin: "/sso/signin",
  signup: "/sso/signup",
  signout: "/sso/signout",
  account: "/sso/account",
};

/**
 * The forum's own sign-in, create-account, sign-out and account links. The
 * chat owns all of these, so this only forwards to it with a checked return
 * URL (which may be a path on this forum).
 */
export async function GET(request: NextRequest) {
  await connection(); // per-request only: never prerendered at build time
  const config = getOsaiSsoConfig();
  const destination = request.nextUrl.searchParams.get("to") ?? "";
  const chatPath = Object.hasOwn(chatPaths, destination) ? chatPaths[destination] : undefined;
  if (!chatPath) {
    return new Response("Unknown destination", { status: 400 });
  }
  const returnUrl = validateReturnUrl(request.nextUrl.searchParams.get("return"), config);
  if (!config.authUrl && useDirectOsaiOAuth() && (destination === "signin" || destination === "signup")) {
    const target = new URL("/auth/osai/login", config.forumUrl);
    target.searchParams.set("return", returnUrl);
    if (destination === "signup") target.searchParams.set("signup", "1");
    return NextResponse.redirect(target, { headers: { "Cache-Control": "no-store" } });
  }
  if (!config.authUrl && useDirectOsaiOAuth() && destination === "signout") {
    return NextResponse.redirect(new URL("/logout", config.forumUrl), { headers: { "Cache-Control": "no-store" } });
  }

  const browserOrigin = config.authUrl ?? config.chatUrl;
  const target = chatPath === "/sso/account"
    ? `${browserOrigin}${chatPath}`
    : `${browserOrigin}${chatPath}?return=${encodeURIComponent(returnUrl)}`;
  const response = NextResponse.redirect(target);
  response.headers.set("Cache-Control", "no-store");
  return response;
}
