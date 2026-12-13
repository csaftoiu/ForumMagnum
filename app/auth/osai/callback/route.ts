import { zaptoNativeAuthEnabled } from "@/lib/auth/zaptoNativeAuth";
import { connection, NextRequest, NextResponse } from "next/server";
import {
  FORUM_OSAI_ATTEMPT, FORUM_OSAI_HINT, FORUM_OSAI_SESSION_SECONDS, forumOsaiCookie,
  SHARED_OSAI_HINT, sharedOsaiHint,
} from "@/lib/auth/osaiForumSession";
import { getForumTypeForRequest } from "@/server/utils/requestUtil";
import { createAndSetToken } from "@/server/vulcan-lib/apollo-server/authentication";
import { userIsBanned } from "@/server/loginTokens";
import {
  constantTimeEquals, fetchProfileWithCode, getOsaiSsoConfig, PENDING_COOKIE,
  PENDING_COOKIE_PATH, unsealPending, upsertUserFromProfile, isOsaiSsoV3Enabled,
} from "@/server/osaiSso/osaiSso";

/** Exchange the provider's one-time code and establish the Forum's host-only session. */
export async function GET(request: NextRequest) {
  await connection();
  if (zaptoNativeAuthEnabled("LessWrong")) return new NextResponse(null, { status: 404 });
  const config = getOsaiSsoConfig();
  const v3 = isOsaiSsoV3Enabled();
  const params = request.nextUrl.searchParams;
  const pending = unsealPending(request.cookies.get(PENDING_COOKIE)?.value, config);
  const returnUrl = pending?.returnUrl ?? `${config.forumUrl}/`;
  const response = NextResponse.redirect(returnUrl, {
    headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
  });

  const state = params.get("state");
  if (!pending || !state || !constantTimeEquals(state, pending.state)) {
    // A previous tab must not clear the pending state of a newer attempt.
    return response;
  }
  const expires = new Date(0);
  response.cookies.set(PENDING_COOKIE, "", { ...forumOsaiCookie, path: PENDING_COOKIE_PATH, expires });

  const code = params.get("code");
  const hint = sharedOsaiHint(request.cookies.get(SHARED_OSAI_HINT)?.value);
  if (!code || params.has("error") || (v3 && (!hint || hint !== pending.browserHint))) {
    return response;
  }

  try {
    const { profile, grant } = await fetchProfileWithCode(code, pending.verifier, config, v3 ? state : undefined);
    if (!profile.active) return response;
    const forumType = getForumTypeForRequest(request);
    const user = await upsertUserFromProfile(profile, config, forumType);
    if (user.deleted || userIsBanned(user)) return response;
    await createAndSetToken(request.headers, user, forumType, grant);
    if (v3 && hint) {
      response.cookies.set(FORUM_OSAI_HINT, hint, { ...forumOsaiCookie, maxAge: FORUM_OSAI_SESSION_SECONDS });
      response.cookies.set(FORUM_OSAI_ATTEMPT, "", { ...forumOsaiCookie, expires });
    }
  } catch {
    // eslint-disable-next-line no-console
    console.error("OSAI SSO: could not complete the Forum session");
  }
  return response;
}
