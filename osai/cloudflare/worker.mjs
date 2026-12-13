import { Container, getContainer } from "@cloudflare/containers";
import { DurableObject } from "cloudflare:workers";
import { forumLoginReturnTo, osaiAccountAction, sharedOsaiAccountUrl } from "../../packages/lesswrong/lib/auth/osaiAccountLinks.ts";
import {
  FORUM_LOGIN_COOKIES, FORUM_OSAI_ATTEMPT, FORUM_OSAI_DOCUMENT, FORUM_OSAI_HINT, forumSessionDestination,
  osaiCookieValue, SHARED_OSAI_HINT, sharedOsaiHint,
} from "../../packages/lesswrong/lib/auth/osaiForumSession.ts";

const slots = [0, 1, 2];
const primaryContainerName = "forum-0";
const targetConcurrency = 4;
const containerEnvNames = [
  "PG_URL",
  "PGUSER",
  "PGPASSWORD",
  "FORUM_DB_MODE",
  "FORUM_DB_SSH_PRIVATE_KEY",
  "FORUM_DB_SSH_KNOWN_HOSTS",
  "FORUM_DB_SSH_HOST",
  "FORUM_DB_SSH_PORT",
  "FORUM_DB_SSH_USER",
  "FORUM_DB_SSH_REMOTE_PORT",
  "OSAI_SSO_CLIENT_ID",
  "OSAI_SSO_CLIENT_SECRET",
  "OSAI_SSO_DIRECT_OAUTH",
  "OSAI_SSO_V3",
  "OSAI_ADMIN_MM_ID",
  "OSAI_CHAT_URL",
  "OSAI_AUTH_URL",
  "OSAI_CHAT_BACKEND_URL",
  "OSAI_FORUM_URL",
  "OSAI_WWW_URL",
  "OSAI_ROCKET_URL",
];

export class ForumContainer extends Container {
  defaultPort = 3000;
  sleepAfter = "5m";
  enableInternet = true;
  pingEndpoint = "localhost/api/health";
  envVars = {
    ...Object.fromEntries(containerEnvNames
      .filter((name) => typeof this.env[name] === "string")
      .map((name) => [name, this.env[name]])),
    PG_MAX_CONNECTIONS: this.env.FORUM_DB_MODE === "managed" ? "3" : "5",
  };
  starting;

  async onActivityExpired() {
    // Use the namespace's existing identity so a request cannot select a warm instance.
    if (this.env.OSAI_GUEST_ONLY !== "true" && this.ctx.container.running &&
        this.ctx.id.equals(this.env.FORUM_CONTAINERS.idFromName(primaryContainerName))) {
      this.renewActivityTimeout();
      return;
    }
    await super.onActivityExpired();
  }

  async startApp() {
    await this.startAndWaitForPorts(this.defaultPort, {
      instanceGetTimeoutMS: 30000,
      portReadyTimeoutMS: 60000,
    });
    const port = this.ctx.container.getTcpPort(this.defaultPort);
    const deadline = Date.now() + 5000;
    while (Date.now() < deadline) {
      try {
        const response = await port.fetch(`http://${this.pingEndpoint}`, { signal: AbortSignal.timeout(1000) });
        await response.body?.cancel();
        if (response.ok) return;
      } catch {
        // The socket may open before the app answers health checks.
      }
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
    await this.destroy();
    throw new Error("Forum did not pass its startup health check");
  }

  async fetch(request) {
    if (this.starting || !this.ctx.container.running || (await this.getState()).status !== "healthy") {
      this.starting ??= this.startApp().finally(() => { this.starting = undefined; });
      await this.starting;
    }
    return this.containerFetch(request, this.defaultPort);
  }
}

function holdResponse(response, release) {
  if (!response.body) {
    release();
    return response;
  }

  const reader = response.body.getReader();
  const body = new ReadableStream({
    async pull(controller) {
      try {
        const { done, value } = await reader.read();
        if (done) {
          release();
          controller.close();
        } else {
          controller.enqueue(value);
        }
      } catch (error) {
        release();
        controller.error(error);
      }
    },
    async cancel(reason) {
      try {
        await reader.cancel(reason);
      } finally {
        release();
      }
    },
  });
  return new Response(body, response);
}

const retryableForumPages = new Set([
  "/", "/allPosts", "/library", "/wikitags/all", "/about", "/faq", "/contact", "/terms", "/privacy",
]);
const nonArticleWikiPaths = new Set(["/w/create", "/w/dashboard", "/w/random"]);
const retryableForumStatus = new Set([500, 502, 503, 504]);
const streamedForumResponse = /text\/(?:event-stream|x-component)/i;

function canRetryForumRead(request, url) {
  const { pathname, searchParams } = url;
  const { headers } = request;
  const accept = headers.get("Accept") ?? "";
  if (!["GET", "HEAD"].includes(request.method) || request.body || request.signal.aborted ||
      ["Upgrade", "Next-Action", "X-HTTP-Method-Override", "X-HTTP-Method", "X-Method-Override", "RSC"]
        .some((name) => headers.has(name)) ||
      /(?:^|,)\s*upgrade\s*(?:,|$)/i.test(headers.get("Connection") ?? "") ||
      streamedForumResponse.test(accept) || /text\/(?:markdown|plain)/i.test(accept) ||
      /^(?:markdown|md)$/i.test(searchParams.get("format") ?? "") ||
      searchParams.has("_rsc") ||
      [...searchParams.keys()].some((name) => name.toLowerCase() === "_method")) {
    return false;
  }
  return retryableForumPages.has(pathname) ||
    /^\/posts\/[\w-]+(?:\/[\w-]+)?$/.test(pathname) ||
    (/^\/w\/[\w-]+$/.test(pathname) && !nonArticleWikiPaths.has(pathname.toLowerCase())) ||
    /^\/_next\/static\/(?:[\w.~-]+\/)*[\w.~-]+$/.test(pathname);
}

export class ForumRouter extends DurableObject {
  inFlight = slots.map(() => 0);

  async fetch(request) {
    const url = new URL(request.url);
    const isStatic = url.pathname.startsWith("/_next/static/");
    const canRetry = canRetryForumRead(request, url);
    let previousSlot;
    for (let attempt = 0; attempt < (canRetry ? 2 : 1); attempt++) {
      if (attempt > 0 && request.signal.aborted) break;
      const availableSlots = slots.filter((index) => index !== previousSlot);
      const slot = isStatic && attempt === 0
        ? 0
        : availableSlots.find((index) => this.inFlight[index] < targetConcurrency)
          ?? availableSlots.reduce((best, index) => this.inFlight[index] < this.inFlight[best] ? index : best);

      if (!isStatic) this.inFlight[slot]++;
      let released = isStatic;
      const release = () => {
        if (!released) {
          released = true;
          this.inFlight[slot]--;
        }
      };

      let result;
      let failure;
      try {
        const container = getContainer(this.env.FORUM_CONTAINERS, slot === 0 ? primaryContainerName : `forum-${slot}`);
        result = await container.fetch(request);
      } catch (error) {
        release();
        if (error?.name === "AbortError" || request.signal.aborted) break;
        failure = "fetch error";
      }

      if (result?.status >= 500) {
        try {
          await result.body?.cancel();
        } catch {
          // A stopped replica can also fail while discarding its error body.
        } finally {
          release();
        }
        if (!retryableForumStatus.has(result.status) ||
            streamedForumResponse.test(result.headers.get("Content-Type") ?? "")) break;
        failure = result.status;
      }

      if (failure !== undefined) {
        if (!canRetry || attempt !== 0 || request.signal.aborted) break;
        console.warn("Forum replica retry", { slot, failure });
        previousSlot = slot;
        continue;
      }

      try {
        const headers = new Headers(result.headers);
        headers.set("X-Forum-Replica", String(slot + 1));
        if (result.webSocket) {
          release();
          return new Response(null, { status: 101, headers, webSocket: result.webSocket });
        }
        const response = isStatic ? result : holdResponse(result, release);
        return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
      } catch {
        release();
        break;
      }
    }
    return new Response("Forum temporarily unavailable", { status: 503, headers: { "Retry-After": "5" } });
  }
}

const proxyTokenHeader = "X-Osai-Forum-Proxy-Token";
const proxyClientIpHeader = "X-Osai-Forum-Client-IP";

async function authenticateProxy(request, token) {
  const supplied = request.headers.get(proxyTokenHeader);
  if (!token || !supplied) return false;
  const encoder = new TextEncoder();
  const values = await Promise.all([supplied, token].map((value) =>
    crypto.subtle.digest("SHA-256", encoder.encode(value))));
  return crypto.subtle.timingSafeEqual(...values);
}

// Some existing GET routes issue credentials, revoke sessions, run jobs, or
// keep credentialed streams open. Ordinary public pages and GraphQL GET
// queries still use the app's normal anonymous read path.
const guestBlockedPath = /^\/(?:auth|oauth|login|logout|crosspostLogin|emailToken|resetPassword|resendVerificationEmail|ckeditor-token|admin|api\/(?:cron|mcp|streamGraphql|notificationEvents|research))(?:\/|$)/i;

function guestOnlyResponse(request) {
  return new Response(request.method === "HEAD" ? null : "Forum sign-in and writes are temporarily unavailable.", {
    status: 503,
    headers: { "Cache-Control": "no-store", "Retry-After": "60", "Content-Type": "text/plain; charset=utf-8" },
  });
}

export default {
  async fetch(request, env) {
    const incoming = new URL(request.url);
    const proxyOrigin = env.OSAI_FORUM_INGRESS_URL;
    const clientIp = proxyOrigin
      ? request.headers.get(proxyClientIpHeader)
      : request.headers.get("CF-Connecting-IP");

    if (!env.OSAI_FORUM_URL || incoming.origin !== (proxyOrigin || new URL(env.OSAI_FORUM_URL).origin)) {
      return new Response("Forum origin is unavailable", { status: 421 });
    }
    if (proxyOrigin && (!clientIp || !(await authenticateProxy(request, env.OSAI_FORUM_PROXY_TOKEN)))) {
      return new Response("Forum origin is unavailable", { status: 403 });
    }

    const url = new URL(env.OSAI_FORUM_URL);
    const v3 = env.OSAI_SSO_V3 === "true" && !!env.OSAI_AUTH_URL;
    const guestOnly = env.OSAI_GUEST_ONLY === "true";
    if (guestOnly) {
      // A malformed flag combination must never fall back to the legacy verifier.
      let path;
      try {
        path = decodeURIComponent(incoming.pathname).replace(/[\\/]+/g, "/");
      } catch {
        return guestOnlyResponse(request);
      }
      if (!v3 || !["GET", "HEAD"].includes(request.method) || guestBlockedPath.test(path) ||
          request.headers.has("Upgrade") || request.headers.has("Next-Action") ||
          request.headers.has("X-HTTP-Method-Override") || request.headers.has("X-Method-Override")) {
        return guestOnlyResponse(request);
      }
    }
    // Shared-account navigation does not need the database or an app replica.
    if (request.method === "GET" && env.OSAI_AUTH_URL && env.OSAI_CHAT_URL && env.OSAI_WWW_URL &&
        (incoming.pathname === "/auth/osai/go" || incoming.pathname === "/login")) {
      const isLoginPage = incoming.pathname === "/login";
      const action = isLoginPage ? "signin" : osaiAccountAction(incoming.searchParams.get("to"));
      if (!action) return new Response("Unknown destination", { status: 400 });
      const returnTo = isLoginPage
        ? forumLoginReturnTo(incoming.searchParams.get("returnTo") ?? undefined)
        : incoming.searchParams.get("return");
      const target = sharedOsaiAccountUrl(action, returnTo, env.OSAI_AUTH_URL, {
        forumUrl: url.origin,
        wwwUrl: new URL(env.OSAI_WWW_URL).origin,
        chatUrl: new URL(env.OSAI_CHAT_URL).origin,
        rocketUrl: env.OSAI_ROCKET_URL ? new URL(env.OSAI_ROCKET_URL).origin : null,
      }, v3);
      return new Response(null, {
        status: 307,
        headers: { Location: target, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
      });
    }
    const managedDatabase = env.FORUM_DB_MODE === "managed";
    const databaseConfigured = managedDatabase
      ? !proxyOrigin && !env.FORUM_DB_SSH_HOST && env.PG_URL && env.PGUSER && env.PGPASSWORD
      : env.FORUM_DB_SSH_HOST;
    if (url.protocol === "https:" && !databaseConfigured) {
      return new Response("Forum temporarily unavailable", { status: 503, headers: { "Retry-After": "5" } });
    }
    url.pathname = incoming.pathname;
    url.search = incoming.search;

    const headers = new Headers(request.headers);
    for (const header of [
      proxyTokenHeader, proxyClientIpHeader, "cf-container-target-port", "CF-Connecting-IP",
      "Forwarded", "X-Forwarded-For", "X-Real-IP", FORUM_OSAI_DOCUMENT,
    ]) {
      headers.delete(header);
    }
    if (guestOnly) {
      const hint = sharedOsaiHint(osaiCookieValue(headers.get("Cookie"), SHARED_OSAI_HINT));
      for (const header of ["Cookie", "Authorization", "Proxy-Authorization", "loginToken"]) {
        headers.delete(header);
      }
      // The hint cannot authorize a request. Pass it to SSR so the client
      // does not mistake its existing cookie for a new sign-in and reload.
      if (hint) headers.set("Cookie", `${SHARED_OSAI_HINT}=${hint}`);
    } else if (v3 && !url.pathname.startsWith("/auth/osai/") && url.pathname !== "/logout") {
      const cookies = headers.get("Cookie");
      const hint = sharedOsaiHint(osaiCookieValue(cookies, SHARED_OSAI_HINT));
      const boundHint = osaiCookieValue(cookies, FORUM_OSAI_HINT);
      const hasLocalSession = FORUM_LOGIN_COOKIES.some((name) => !!osaiCookieValue(cookies, name));
      const isDocument = request.method === "GET" && headers.get("Sec-Fetch-Dest") === "document"
        && !/^\/(?:api(?:\/|$)|graphql(?:\/|$)|_next(?:\/|$))/.test(url.pathname);
      if (isDocument && hasLocalSession && !hint) {
        return new Response(null, {
          status: 307,
          headers: { Location: forumSessionDestination(url.origin, "logout", url.href), "Cache-Control": "no-store" },
        });
      }
      const hasCurrentSession = hasLocalSession && hint && hint === boundHint;
      if (isDocument && hint && !hasCurrentSession && hint !== osaiCookieValue(cookies, FORUM_OSAI_ATTEMPT)) {
        return new Response(null, {
          status: 307,
          headers: { Location: forumSessionDestination(url.origin, "login", url.href), "Cache-Control": "no-store" },
        });
      }
      if (!hasCurrentSession) {
        // Do not allow direct API requests to use a mismatched or cleared browser session.
        headers.delete("loginToken");
        if (hasLocalSession) {
          const retained = cookies.split(";").map((part) => part.trim())
            .filter((part) => !FORUM_LOGIN_COOKIES.some((name) => part.startsWith(`${name}=`)));
          if (retained.length) headers.set("Cookie", retained.join("; "));
          else headers.delete("Cookie");
        }
      } else if (isDocument) {
        headers.set(FORUM_OSAI_DOCUMENT, url.pathname + url.search);
      }
    }
    if (clientIp) headers.set("X-Forwarded-For", clientIp);
    headers.set("Host", url.host);
    headers.set("X-Forwarded-Host", url.host);
    headers.set("X-Forwarded-Proto", url.protocol.slice(0, -1));
    headers.set("X-Forwarded-Port", url.port || (url.protocol === "https:" ? "443" : "80"));
    const router = env.FORUM_ROUTER.getByName("forum", { locationHint: managedDatabase ? "enam" : "weur" });
    const response = await router.fetch(new Request(url, new Request(request, { headers })));
    if (!guestOnly) return response;
    const guestResponse = new Response(response.body, response);
    guestResponse.headers.delete("Set-Cookie");
    guestResponse.headers.set("Cache-Control", "no-store");
    return guestResponse;
  },
};
