import { validateReturnUrl } from "@/lib/auth/osaiReturn";
// Tests for the security-relevant pure parts of server/osaiSso/osaiSso.ts

jest.mock("@/server/sql/sqlClient", () => ({}));
jest.mock("@/server/collections/users/collection", () => ({ Users: {} }));
jest.mock("@/server/collections/users/mutations", () => ({}));
jest.mock("@/server/vulcan-lib/createContexts", () => ({}));
jest.mock("@/server/vulcan-lib/apollo-server/authentication", () => ({}));

jest.mock("next/server", () => ({
  ...jest.requireActual("next/server"),
  connection: async () => {},
}));

import { NextRequest } from "next/server";
import { GET as go } from "../../../app/auth/osai/go/route";
import { authorizeUrl, newPendingSignIn, sealPending, signupUrl, unsealPending } from "../server/osaiSso/osaiSso";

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
  afterEach(() => jest.restoreAllMocks());

  test.each(["signin", "signup", "signout"])("sends %s through shared auth with the exact return URL", async (destination) => {
    jest.replaceProperty(process, "env", {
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
    });
    const returnUrl = "https://forum.osaid.io/w/topic?q=a%2Fb#section";
    const source = new URL("/auth/osai/go", returnUrl);
    source.search = new URLSearchParams({ to: destination, return: returnUrl }).toString();
    const response = await go(new NextRequest(source));
    const target = new URL(response.headers.get("location")!);
    expect(target.origin).toBe("https://auth.osaid.io");
    expect(target.pathname).toBe(`/sso/${destination}`);
    expect(target.searchParams.get("return")).toBe(returnUrl);
  });

  test("keeps the existing Zapto sign-in destination when shared auth is unset", async () => {
    jest.replaceProperty(process, "env", {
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
    });
    const response = await go(new NextRequest("https://osai-defenders.zapto.org/auth/osai/go?to=signin&return=%2Fw%2Ftopic"));
    const target = new URL(response.headers.get("location")!);
    expect(target.origin).toBe("https://osai-defense-chat.zapto.org");
    expect(target.pathname).toBe("/sso/signin");
    expect(target.searchParams.get("return")).toBe("https://osai-defenders.zapto.org/w/topic");
  });
});
