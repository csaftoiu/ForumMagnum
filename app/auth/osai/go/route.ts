import { connection, NextRequest, NextResponse } from "next/server";
import { getOsaiSsoConfig, validateReturnUrl } from "@/server/osaiSso/osaiSso";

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
  const chatPath = chatPaths[request.nextUrl.searchParams.get("to") ?? ""];
  if (!chatPath) {
    return new Response("Unknown destination", { status: 400 });
  }
  const returnUrl = validateReturnUrl(request.nextUrl.searchParams.get("return"), config);
  const target = chatPath === "/sso/account"
    ? `${config.chatUrl}${chatPath}`
    : `${config.chatUrl}${chatPath}?return=${encodeURIComponent(returnUrl)}`;
  const response = NextResponse.redirect(target);
  response.headers.set("Cache-Control", "no-store");
  return response;
}
