import { turnstileSiteKeySetting } from "@/lib/instanceSettings";

const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

async function tokenIsValid(secret: string, token: string): Promise<boolean> {
  try {
    const response = await fetch(VERIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ secret, response: token }),
      signal: AbortSignal.timeout(10000),
    });
    const result = await response.json();
    if (!result.success) {
      // eslint-disable-next-line no-console
      console.log("Sign-up check failed:", result["error-codes"]);
    }
    return result.success === true;
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error("Could not reach Cloudflare Turnstile:", e);
    return false;
  }
}

/**
 * Throws unless the sign-up form's Cloudflare Turnstile token
 * (components/osai/SignupHumanCheck.tsx) is valid. Does nothing until both
 * Turnstile keys are set.
 */
export async function checkSignupIsHuman(token: string | null | undefined, context: ResolverContext) {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret || !turnstileSiteKeySetting.get(context)) return;
  if (!token || !await tokenIsValid(secret, token)) {
    throw new Error("We couldn't confirm you're human. Please wait a few seconds and try again.");
  }
}
