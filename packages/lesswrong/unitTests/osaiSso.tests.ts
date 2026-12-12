// Tests for the security-relevant pure parts of server/osaiSso/osaiSso.ts

jest.mock("@/server/sql/sqlClient", () => ({}));
jest.mock("@/server/collections/users/collection", () => ({ Users: {} }));
jest.mock("@/server/collections/users/mutations", () => ({}));
jest.mock("@/server/vulcan-lib/createContexts", () => ({}));
jest.mock("@/server/vulcan-lib/apollo-server/authentication", () => ({}));

import { authorizeUrl, newPendingSignIn, sealPending, signupUrl, unsealPending, validateReturnUrl } from "../server/osaiSso/osaiSso";

const config = {
  clientId: "id",
  clientSecret: "test-secret",
  adminMmId: "admin",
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
