import { ZAPTO_FORUM_ORIGIN, zaptoNativeAuthEnabled } from "@/lib/auth/zaptoNativeAuth";
import { connection, NextRequest, NextResponse } from 'next/server';
import { endOsaiForumSession } from '@/server/osaiSso/endOsaiForumSession';
import { getOsaiSsoConfig, isDirectOsaiOAuthEnabled } from '@/server/osaiSso/osaiSso';

// Signing out of the forum signs out of all three OSAI Defense sites: the chat
// ends its own session and then visits each site's /auth/osai/logout.
export async function GET(request: NextRequest) {
  await connection(); // per-request only: never prerendered at build time
  if (zaptoNativeAuthEnabled("LessWrong")) {
    return endOsaiForumSession(request, `${ZAPTO_FORUM_ORIGIN}/`);
  }
  const config = getOsaiSsoConfig();
  if (config.authUrl) {
    const target = new URL("/sso/signout", config.authUrl);
    target.searchParams.set("return", `${config.forumUrl}/`);
    return endOsaiForumSession(request, target.href);
  }
  if (isDirectOsaiOAuthEnabled()) {
    // The provider accepts its own origin as a return target and runs its
    // existing shared logout trip after we clear this origin's session.
    return endOsaiForumSession(request, `${config.chatUrl}/sso/signout`);
  }
  const target = `${config.chatUrl}/sso/signout?return=${encodeURIComponent(`${config.forumUrl}/`)}`;
  const response = NextResponse.redirect(target);
  response.headers.set("Cache-Control", "no-store");
  return response;
}

export async function POST(request: NextRequest) {
  return GET(request);
}
