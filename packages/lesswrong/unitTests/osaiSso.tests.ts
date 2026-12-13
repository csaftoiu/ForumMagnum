import { validateReturnUrl } from "@/lib/auth/osaiReturn";
// Tests for the security-relevant pure parts of server/osaiSso/osaiSso.ts

jest.mock("@/server/sql/sqlClient", () => ({}));
jest.mock("@/server/collections/users/collection", () => ({ Users: {} }));
jest.mock("@/server/collections/users/mutations", () => ({}));
jest.mock("@/server/vulcan-lib/createContexts", () => ({}));
jest.mock("@/server/vulcan-lib/apollo-server/authentication", () => ({}));

jest.mock("next/server", () => ({
  ...(jest.requireActual("next/server") as typeof import("next/server")),
  connection: async () => {},
}));

import { NextRequest } from "next/server";
import { GET as go } from "../../../app/auth/osai/go/route";
import { authorizeUrl, fetchForumGrant, newPendingSignIn, sealPending, signupUrl, unsealPending } from "../server/osaiSso/osaiSso";

const config = {
  clientId: "id",
  clientSecret: "test-secret",
  adminMmId: "admin",
  authUrl: null,
  chatUrl: "https://chat.example",
  chatBackendUrl: "http://127.0.0.1:8872",
  forumUrl: "https://forum.example",
  wwwUrl: "https://www.example:8443",
  rocketUrl: null as string | null,
};

describe("validateReturnUrl", () => {
  test("keeps same-site deep links, including query and hash", () => {
    expect(validateReturnUrl("/w/glossary?from=x#glossary", config)).toBe("https://forum.example/w/glossary?from=x#glossary");
    expect(validateReturnUrl("https://chat.example/team/channels/town", config)).toBe("https://chat.example/team/channels/town");
    expect(validateReturnUrl("https://www.example:8443/about", config)).toBe("https://www.example:8443/about");
  });
  test("falls back to the forum front page for anything else", () => {
    for (const bad of [
      undefined, "", "//evil.example/", "https://evil.example/", "https://forum.example.evil.example/",
      "https://user@forum.example/", "https://www.example/about", "http://forum.example/",
      "https://forum.example:443/", "/\\evil.example", "/x\ny", "javascript:alert(1)", "/" + "a".repeat(2050),
    ]) {
      expect(validateReturnUrl(bad, config)).toBe("https://forum.example/");
    }
  });
  test("accepts the optional fourth site only when configured", () => {
    expect(validateReturnUrl("https://rocket.example/home", config)).toBe("https://forum.example/");
    expect(validateReturnUrl("https://rocket.example/home", { ...config, rocketUrl: "https://rocket.example" })).toBe("https://rocket.example/home");
  });
});

describe("pending sign-in cookie", () => {
  test("round-trips and rejects tampering", () => {
    const { pending } = newPendingSignIn("https://forum.example/x");
    const sealed = sealPending(pending, config);
    expect(unsealPending(sealed, config)).toEqual(pending);
    const tampered = sealed.slice(0, -2) + (sealed.endsWith("A") ? "BB" : "AA");
    expect(unsealPending(tampered, config)).toBeNull();
    expect(unsealPending(sealed, { ...config, clientSecret: "other" })).toBeNull();
  });
});

test("signup resumes the same authorization at Mattermost with the Workers callback", () => {
  const authorize = authorizeUrl(config, "test-state", "test-challenge");
  const signup = new URL(signupUrl(config, authorize));
  expect(signup.origin).toBe(config.chatUrl);
  expect(signup.pathname).toBe("/signup_user_complete");
  const continuation = signup.searchParams.get("redirect_to")!;
  expect(continuation).toMatch(/^\/oauth\/authorize\?/);
  expect(new URL(continuation, config.chatUrl).href).toBe(authorize);
  expect(new URL(authorize).searchParams.get("redirect_uri")).toBe(
    "https://forum.example/auth/osai/callback",
  );
});

describe("forum sign-in entry point", () => {
  const originalEnv = process.env;
  afterEach(() => {
    process.env = originalEnv;
  });

  test.each(["signin", "signup", "signout"])("sends %s through shared auth with the exact return URL", async (destination) => {
    process.env = {
      ...process.env,
      OSAI_SSO_CLIENT_ID: config.clientId,
      OSAI_SSO_CLIENT_SECRET: config.clientSecret,
      OSAI_ADMIN_MM_ID: config.adminMmId,
      OSAI_CHAT_URL: "https://mm.osaid.io",
      OSAI_CHAT_BACKEND_URL: "https://mm.osaid.io",
      OSAI_FORUM_URL: "https://forum.osaid.io",
      OSAI_WWW_URL: "https://osaid.io",
      OSAI_AUTH_URL: "https://auth.osaid.io",
      OSAI_SSO_DIRECT_OAUTH: "true",
      OSAI_SSO_V3: "false",
    };
    const returnUrl = "https://forum.osaid.io/w/topic?q=a%2Fb#section";
    const source = new URL("/auth/osai/go", returnUrl);
    source.search = new URLSearchParams({ to: destination, return: returnUrl }).toString();
    const response = await go(new NextRequest(source));
    const target = new URL(response.headers.get("location")!);
    expect(target.origin).toBe("https://auth.osaid.io");
    expect(target.pathname).toBe(`/sso/${destination}`);
    expect(target.searchParams.get("return")).toBe(returnUrl);
  });

  test("v3 routes the shared screen to a fresh Forum exchange and the exact page", async () => {
    process.env = {
      ...process.env,
      OSAI_SSO_CLIENT_ID: config.clientId,
      OSAI_SSO_CLIENT_SECRET: config.clientSecret,
      OSAI_ADMIN_MM_ID: config.adminMmId,
      OSAI_CHAT_URL: config.chatUrl,
      OSAI_CHAT_BACKEND_URL: config.chatBackendUrl,
      OSAI_FORUM_URL: config.forumUrl,
      OSAI_WWW_URL: config.wwwUrl,
      OSAI_AUTH_URL: "https://auth.example",
      OSAI_SSO_V3: "true",
    };
    const exact = `${config.forumUrl}/w/topic?q=a%2Fb#section`;
    const source = new URL("/auth/osai/go", config.forumUrl);
    source.search = new URLSearchParams({ to: "signin", return: exact }).toString();
    const response = await go(new NextRequest(source));
    const signin = new URL(response.headers.get("location")!);
    const login = new URL(signin.searchParams.get("return")!);
    expect(signin.origin + signin.pathname).toBe("https://auth.example/sso/signin");
    expect(login.origin + login.pathname).toBe(`${config.forumUrl}/auth/osai/login`);
    expect(login.searchParams.get("return")).toBe(exact);
    const authorize = new URL(authorizeUrl(config, "state", "challenge", true));
    expect(authorize.searchParams.get("prompt")).toBe("none");
    expect(authorize.searchParams.get("code_challenge_method")).toBe("S256");
  });

  test("keeps the existing Zapto sign-in destination when shared auth is unset", async () => {
    process.env = {
      ...process.env,
      OSAI_SSO_CLIENT_ID: config.clientId,
      OSAI_SSO_CLIENT_SECRET: config.clientSecret,
      OSAI_ADMIN_MM_ID: config.adminMmId,
      OSAI_CHAT_URL: "https://osai-defense-chat.zapto.org",
      OSAI_CHAT_BACKEND_URL: config.chatBackendUrl,
      OSAI_FORUM_URL: "https://osai-defenders.zapto.org",
      OSAI_WWW_URL: "https://osai-defense.zapto.org",
      OSAI_SSO_DIRECT_OAUTH: "false",
      OSAI_AUTH_URL: "",
      OSAI_SSO_V3: "false",
    };
    const response = await go(new NextRequest("https://osai-defenders.zapto.org/auth/osai/go?to=signin&return=%2Fw%2Ftopic"));
    const target = new URL(response.headers.get("location")!);
    expect(target.origin).toBe("https://osai-defense-chat.zapto.org");
    expect(target.pathname).toBe("/sso/signin");
    expect(target.searchParams.get("return")).toBe("https://osai-defenders.zapto.org/w/topic");
  });
});

test("binds only a grant matching the OAuth-authenticated account", async () => {
  const subject = "a".repeat(26);
  const grant = "x".repeat(22);
  const expiry = Date.now() + 60_000;
  const lookup = jest.spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(Response.json({ grant, mm_user_id: subject, expires_at: expiry }))
    .mockResolvedValueOnce(Response.json({ grant, mm_user_id: "b".repeat(26) }))
    .mockResolvedValueOnce(new Response(null, { status: 404 }))
    .mockResolvedValueOnce(Response.json({ grant, mm_user_id: subject }));
  try {
    await expect(fetchForumGrant("state", subject, config)).resolves.toEqual({ grant, mmUserId: subject, expiresAt: new Date(expiry) });
    await expect(fetchForumGrant("state", subject, config)).rejects.toThrow("account mismatch");
    await expect(fetchForumGrant("state", subject, config)).rejects.toThrow("Cannot verify");
    await expect(fetchForumGrant("state", subject, config)).rejects.toThrow("expiry");
  } finally {
    lookup.mockRestore();
  }
});
