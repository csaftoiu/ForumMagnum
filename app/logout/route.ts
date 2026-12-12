import { connection, NextRequest, NextResponse } from 'next/server';
import { getOsaiSsoConfig } from '@/server/osaiSso/osaiSso';

// Signing out of the forum signs out of all three OSAI Defense sites: the chat
// ends its own session and then visits each site's /auth/osai/logout.
export async function GET(request: NextRequest) {
  await connection(); // per-request only: never prerendered at build time
  const config = getOsaiSsoConfig();
  const target = `${config.chatUrl}/sso/signout?return=${encodeURIComponent(`${config.forumUrl}/`)}`;
  const response = NextResponse.redirect(target);
  response.headers.set("Cache-Control", "no-store");
  return response;
}

export async function POST(request: NextRequest) {
  return GET(request);
}
