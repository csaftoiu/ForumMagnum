import { connection, NextRequest, NextResponse } from "next/server";
import { getForumTypeForRequest } from "@/server/utils/requestUtil";
import { createAndSetToken } from "@/server/vulcan-lib/apollo-server/authentication";
import { userIsBanned } from "@/server/loginTokens";
import {
  constantTimeEquals, fetchProfileWithCode, getOsaiSsoConfig, PENDING_COOKIE, PENDING_COOKIE_PATH,
  unsealPending, upsertUserFromProfile, isDirectOsaiOAuthEnabled,
} from "@/server/osaiSso/osaiSso";

/**
 * The chat sends the browser back here with a one-time code. On any failure
 * the visitor goes on to their return URL signed out (never a redirect loop).
 */
export async function GET(request: NextRequest) {
  await connection(); // per-request only: never prerendered at build time
  const config = getOsaiSsoConfig();
  const params = request.nextUrl.searchParams;
  const pending = unsealPending(request.cookies.get(PENDING_COOKIE)?.value, config);
  const returnUrl = pending?.returnUrl ?? `${config.forumUrl}/`;

  let failure: string | null = null;
  const code = params.get("code");
  const state = params.get("state");
  if (!pending) {
    failure = "no pending sign-in (expired or missing cookie)";
  } else if (params.get("error")) {
    failure = "the chat refused the sign-in";
  } else if (!code || !state || !constantTimeEquals(state, pending.state)) {
    failure = "missing code or state mismatch";
  } else {
    try {
      const profile = await fetchProfileWithCode(code, pending.verifier, config);
      if (!profile.active) {
        failure = "chat account is deactivated";
      } else {
        const forumType = getForumTypeForRequest(request);
        const user = await upsertUserFromProfile(profile, config, forumType);
        if (user.deleted || userIsBanned(user)) {
          failure = `forum user ${user._id} is deleted or banned`;
        } else {
          await createAndSetToken(request.headers, user, forumType);
        }
      }
    } catch (e) {
      failure = isDirectOsaiOAuthEnabled() ? "OAuth exchange or forum account setup failed" : (e as Error).message;
    }
  }
  if (failure) {
    // eslint-disable-next-line no-console
    console.error(`OSAI SSO: sign-in failed: ${failure}`);
  }

  const response = NextResponse.redirect(returnUrl);
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  response.cookies.set(PENDING_COOKIE, "", {
    path: PENDING_COOKIE_PATH, expires: new Date(0), httpOnly: true, secure: true, sameSite: "lax",
  });
  return response;
}
