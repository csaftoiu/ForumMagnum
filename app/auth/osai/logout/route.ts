import { validateReturnUrl } from "@/lib/auth/osaiReturn";
import { connection, NextRequest } from "next/server";
import { getOsaiSsoConfig } from "@/server/osaiSso/osaiSso";
import { endOsaiForumSession } from "@/server/osaiSso/endOsaiForumSession";

/** One hop of the sign-out-everywhere trip: end this forum's session, go on to `return`. */
export async function GET(request: NextRequest) {
  await connection();
  const config = getOsaiSsoConfig();
  const returnUrl = validateReturnUrl(request.nextUrl.searchParams.get("return"), config);
  return endOsaiForumSession(request, returnUrl);
}
