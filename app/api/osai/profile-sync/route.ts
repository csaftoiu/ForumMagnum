import { zaptoNativeAuthEnabled } from "@/lib/auth/zaptoNativeAuth";
import { NextRequest, NextResponse } from "next/server";
import { getForumTypeForRequest } from "@/server/utils/requestUtil";
import { constantTimeEquals, getOsaiSsoConfig, syncProfilesFromChat } from "@/server/osaiSso/osaiSso";

/**
 * Pulls name and active-state changes from the chat. Called every 60 s by this
 * server itself (instrumentation.js); authorised with the SSO client secret.
 */
export async function POST(request: NextRequest) {
  if (zaptoNativeAuthEnabled("LessWrong")) return new Response(null, { status: 404 });
  const config = getOsaiSsoConfig();
  const auth = request.headers.get("authorization") ?? "";
  if (!constantTimeEquals(auth, `Bearer ${config.clientSecret}`)) {
    return new Response("Unauthorized", { status: 401 });
  }
  const result = await syncProfilesFromChat(getForumTypeForRequest(request), config);
  if (!result) return new Response(null, { status: 204 });
  return NextResponse.json(result);
}
