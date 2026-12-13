import { siteUrlSetting } from "@/lib/instanceSettings";
import { ZAPTO_FORUM_ORIGIN } from "@/lib/auth/zaptoNativeAuth";
import { validateReturnUrl } from "@/lib/auth/osaiReturn";
// Tests for the security-relevant pure parts of server/osaiSso/osaiSso.ts

jest.mock("@/server/sql/sqlClient", () => ({}));
jest.mock("@/server/collections/users/collection", () => ({ Users: { findOne: jest.fn() } }));
jest.mock("@/server/collections/users/mutations", () => ({}));
jest.mock("@/server/vulcan-lib/createContexts", () => ({}));
jest.mock("@/server/vulcan-lib/apollo-server/authentication", () => ({ createAndSetToken: jest.fn() }));
jest.mock("@/server/utils/requestUtil", () => ({ getForumTypeForRequest: () => "LessWrong" }));
jest.mock("@/server/loginTokens", () => ({ userIsBanned: () => false }));

jest.mock("next/server", () => ({
  ...(jest.requireActual("next/server") as typeof import("next/server")),
  connection: async () => {},
}));

import { NextRequest } from "next/server";
import { GET as callback } from "../../../app/auth/osai/callback/route";
import { FORUM_OSAI_HINT, SHARED_OSAI_HINT } from "@/lib/auth/osaiForumSession";
import { Users } from "@/server/collections/users/collection";
import { createAndSetToken } from "@/server/vulcan-lib/apollo-server/authentication";
import { GET as go } from "../../../app/auth/osai/go/route";
import { authorizeUrl, fetchForumGrant, newPendingSignIn, PENDING_COOKIE, sealPending, signupUrl, unsealPending } from "../server/osaiSso/osaiSso";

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

test("Zapto legacy links stay on the forum and the OAuth callback is disabled", async () => {
  const site = jest.spyOn(siteUrlSetting, "get").mockReturnValue(ZAPTO_FORUM_ORIGIN);
  try {
    const source = new URL("/auth/osai/go", ZAPTO_FORUM_ORIGIN);
    source.search = new URLSearchParams({ to: "signup", return: "/posts/id/title#comment" }).toString();
    const response = await go(new NextRequest(source));
    const native = new URL(response.headers.get("location")!);
    expect(native.origin).toBe(ZAPTO_FORUM_ORIGIN);
    expect(native.pathname).toBe("/login");
    expect(native.searchParams.get("signup")).toBe("true");
    expect(native.searchParams.get("returnTo")).toBe("/posts/id/title#comment");

    source.searchParams.set("return", "https://other.example/");
    const unsafeReturn = new URL((await go(new NextRequest(source))).headers.get("location")!);
    expect(unsafeReturn.searchParams.get("returnTo")).toBe("/");

    const retiredCallback = await callback(new NextRequest(new URL("/auth/osai/callback", ZAPTO_FORUM_ORIGIN)));
    expect(retiredCallback.status).toBe(404);
  } finally {
    site.mockRestore();
  }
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

function deferredResponse() {
  let resolve!: (response: Response) => void;
  const promise = new Promise<Response>(accept => { resolve = accept; });
  return { promise, resolve };
}

describe("forum callback grant and OAuth bearer cleanup", () => {
  const subject = "a".repeat(26);
  const grant = "x".repeat(22);
  const originalEnv = process.env;

  beforeEach(() => {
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
    (Users.findOne as jest.Mock).mockResolvedValue({
      username: "test-user", displayName: "test-user", isAdmin: false,
    });
  });

  afterEach(() => {
    process.env = originalEnv;
    jest.restoreAllMocks();
    jest.clearAllMocks();
  });

  test.each(["grant-first", "logout-first", "grant-failed", "grant-expired"] as const)(
    "settles both provider operations before local writes: %s", async (order) => {
      const now = Date.now();
      const clock = jest.spyOn(Date, "now").mockReturnValue(now);
      jest.spyOn(console, "error").mockImplementation(() => {});
      const { pending } = newPendingSignIn(`${config.forumUrl}/w/topic?from=oauth#heading`, "h".repeat(22));
      const source = new URL("/auth/osai/callback", config.forumUrl);
      source.search = new URLSearchParams({ state: pending.state, code: "synthetic-code" }).toString();
      const request = new NextRequest(source, {
        headers: { Cookie: `${PENDING_COOKIE}=${sealPending(pending, config)}; ${SHARED_OSAI_HINT}=${pending.browserHint}` },
      });
      const { promise: grantResponse, resolve: finishGrant } = deferredResponse();
      const { promise: logoutResponse, resolve: finishLogout } = deferredResponse();
      const provider = jest.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
        switch (new URL(String(input)).pathname) {
          case "/oauth/access_token": return Response.json({ access_token: "synthetic-bearer" });
          case "/api/v4/users/me": return Response.json({ id: subject, username: "test-user", delete_at: 0 });
          case "/api/v4/users/logout": return logoutResponse;
          case "/plugins/org.osaidefense.sso/api/v1/grant": return grantResponse;
          default: throw new Error("Unexpected provider operation");
        }
      });
      let complete = false;
      const responsePromise = callback(request).then(response => {
        complete = true;
        return response;
      });
      const flush = () => new Promise(resolve => setImmediate(resolve));
      const expiresAt = now + 60_000;
      const verifyGrant = () => finishGrant(order === "grant-failed"
        ? new Response(null, { status: 404 })
        : Response.json({ grant, mm_user_id: subject, expires_at: expiresAt }));

      try {
        await flush();
        expect(provider.mock.calls.map(([url]) => new URL(String(url)).pathname)).toEqual([
          "/oauth/access_token", "/api/v4/users/me", "/api/v4/users/logout",
          "/plugins/org.osaidefense.sso/api/v1/grant",
        ]);
        if (order === "logout-first") finishLogout(new Response(null, { status: 200 }));
        else verifyGrant();
        await flush();
        expect(complete).toBe(false);
        expect(Users.findOne).not.toHaveBeenCalled();
        expect(createAndSetToken).not.toHaveBeenCalled();

        if (order === "grant-expired") clock.mockReturnValue(expiresAt);
        if (order === "logout-first") verifyGrant();
        else finishLogout(new Response(null, { status: 200 }));
        const response = await responsePromise;
        expect(response.headers.get("location")).toBe(pending.returnUrl);
        if (order === "grant-failed" || order === "grant-expired") {
          expect(Users.findOne).not.toHaveBeenCalled();
          expect(createAndSetToken).not.toHaveBeenCalled();
          expect(response.cookies.has(FORUM_OSAI_HINT)).toBe(false);
        } else {
          expect(createAndSetToken).toHaveBeenCalledWith(
            expect.anything(), expect.anything(), "LessWrong",
            { grant, mmUserId: subject, expiresAt: new Date(expiresAt) },
          );
          expect(response.cookies.get(FORUM_OSAI_HINT)?.value).toBe(pending.browserHint);
        }
      } finally {
        finishLogout(new Response(null, { status: 200 }));
        verifyGrant();
        await responsePromise;
      }
    },
  );
});
