import { zaptoNativeAuthEnabled } from "@/lib/auth/zaptoNativeAuth";
import { redirectToZaptoAccount } from "@/server/osaiSso/zaptoAccountRedirects";
import { validateReturnUrl } from "@/lib/auth/osaiReturn";
import { connection, NextRequest, NextResponse } from "next/server";
import { getOsaiSsoConfig, isDirectOsaiOAuthEnabled, isOsaiSsoV3Enabled } from "@/server/osaiSso/osaiSso";

import { osaiAccountAction, sharedOsaiAccountUrl } from "@/lib/auth/osaiAccountLinks";

/**
 * The forum's own sign-in, create-account, sign-out and account links. The
 * chat owns all of these, so this only forwards to it with a checked return
 * URL (which may be a path on this forum).
 */
export async function GET(request: NextRequest) {
  await connection(); // per-request only: never prerendered at build time
  const destination = osaiAccountAction(request.nextUrl.searchParams.get("to"));
  if (!destination) {
    return new Response("Unknown destination", { status: 400 });
  }
  if (zaptoNativeAuthEnabled("LessWrong")) {
    return redirectToZaptoAccount(request, destination);
  }
  const config = getOsaiSsoConfig();
  const returnUrl = validateReturnUrl(request.nextUrl.searchParams.get("return"), config);
  if (!config.authUrl && isDirectOsaiOAuthEnabled() && (destination === "signin" || destination === "signup")) {
    const target = new URL("/auth/osai/login", config.forumUrl);
    target.searchParams.set("return", returnUrl);
    if (destination === "signup") target.searchParams.set("signup", "1");
    return NextResponse.redirect(target, { headers: { "Cache-Control": "no-store" } });
  }
  if (!config.authUrl && isDirectOsaiOAuthEnabled() && destination === "signout") {
    return NextResponse.redirect(new URL("/logout", config.forumUrl), { headers: { "Cache-Control": "no-store" } });
  }

  return NextResponse.redirect(sharedOsaiAccountUrl(destination, returnUrl, config.authUrl ?? config.chatUrl, config, isOsaiSsoV3Enabled()), {
    headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
  });
}
