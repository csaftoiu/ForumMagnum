import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const [publicOrigin, destination, routing] = process.argv.slice(2);
if (!publicOrigin || !destination || process.argv.length > 5) {
  throw new Error("Usage: node write-config.mjs PUBLIC_ORIGIN DESTINATION [INGRESS_ORIGIN | --custom-domain]");
}

const url = new URL(publicOrigin);
const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
if (url.origin !== publicOrigin.replace(/\/$/, "") ||
    (url.protocol !== "https:" && !(loopback && url.protocol === "http:"))) {
  throw new Error("Specify an HTTPS origin or a loopback HTTP origin for local testing");
}

const customDomain = routing === "--custom-domain";
const ingressOrigin = customDomain ? undefined : routing;
if (customDomain && (url.protocol !== "https:" || url.port ||
    !/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z](?:[a-z0-9-]*[a-z0-9])?$/i.test(url.hostname) ||
    url.hostname === "workers.dev" || url.hostname.endsWith(".workers.dev"))) {
  throw new Error("Custom domain mode requires an HTTPS DNS hostname on its default port");
}

if (ingressOrigin) {
  const ingress = new URL(ingressOrigin);
  if (ingress.origin !== ingressOrigin || ingress.protocol !== "https:" || ingress.port ||
      !ingress.hostname.endsWith(".workers.dev") || ingress.origin === url.origin ||
      url.protocol !== "https:") {
    throw new Error("Proxy mode requires a distinct HTTPS workers.dev ingress origin");
  }
}

const config = JSON.parse(readFileSync(new URL("./wrangler.jsonc", import.meta.url), "utf8"));
const resolvePath = (path) => fileURLToPath(new URL(path, import.meta.url));
config.main = resolvePath(config.main);
config.vars.OSAI_FORUM_URL = url.origin;
const sharedImageVars = {};
if (process.env.OSAI_SSO_V3 === "true") {
  config.vars.OSAI_SSO_V3 = "true";
  sharedImageVars.OSAI_SSO_V3 = "true";
  for (const name of ["OSAI_WWW_URL", "OSAI_CHAT_URL", "OSAI_ROCKET_URL"]) {
    const value = process.env[name];
    const site = URL.canParse(value) && new URL(value);
    if (!site || site.protocol !== "https:" || site.origin !== value) {
      throw new Error(`${name} must be an explicit HTTPS origin for the v3 image`);
    }
    sharedImageVars[name] = value;
  }
}
if (process.env.OSAI_GUEST_ONLY === "true") {
  if (config.vars.OSAI_SSO_V3 !== "true") throw new Error("Guest-only mode requires the v3 verifier");
  config.vars.OSAI_GUEST_ONLY = "true";
}
if (ingressOrigin) config.vars.OSAI_FORUM_INGRESS_URL = ingressOrigin;
if (customDomain) {
  config.workers_dev = false;
  config.routes = [{ pattern: url.hostname, custom_domain: true }];
  config.vars.FORUM_DB_MODE = "managed";
  for (const container of config.containers) {
    container.constraints = { regions: ["ENAM"] };
  }
}
for (const container of config.containers) {
  container.image = resolvePath(container.image);
  container.image_build_context = resolvePath(container.image_build_context);
  container.image_vars = { OSAI_FORUM_URL: url.origin, ...sharedImageVars };
}

writeFileSync(destination, JSON.stringify(config, null, 2) + "\n", { flag: "wx" });
