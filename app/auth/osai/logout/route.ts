import { zaptoNativeAuthEnabled } from "@/lib/auth/zaptoNativeAuth";
import { FORUM_OSAI_ATTEMPT, FORUM_OSAI_SESSION_SECONDS, forumOsaiCookie, SHARED_OSAI_HINT, sharedOsaiHint } from "@/lib/auth/osaiForumSession";
import { validateReturnUrl } from "@/lib/auth/osaiReturn";
import { connection, NextRequest, NextResponse } from "next/server";
import { getOsaiSsoConfig, isOsaiSsoV3Enabled } from "@/server/osaiSso/osaiSso";
import { endOsaiForumSession } from "@/server/osaiSso/endOsaiForumSession";

/** One hop of the sign-out-everywhere trip: end this forum's session, go on to `return`. */
export async function GET(request: NextRequest) {
  await connection();
  if (zaptoNativeAuthEnabled("LessWrong")) return new NextResponse(null, { status: 404 });
  const config = getOsaiSsoConfig();
  const returnUrl = validateReturnUrl(request.nextUrl.searchParams.get("return"), config);
  const response = await endOsaiForumSession(request, returnUrl);
  const hint = isOsaiSsoV3Enabled() ? sharedOsaiHint(request.cookies.get(SHARED_OSAI_HINT)?.value) : undefined;
  if (hint) response.cookies.set(FORUM_OSAI_ATTEMPT, hint, { ...forumOsaiCookie, maxAge: FORUM_OSAI_SESSION_SECONDS });
  return response;
}
