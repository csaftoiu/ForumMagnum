import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const [publicOrigin, destination] = process.argv.slice(2);
if (!publicOrigin || !destination || process.argv.length !== 4) {
  throw new Error("Usage: node write-config.mjs PUBLIC_ORIGIN DESTINATION");
}

const url = new URL(publicOrigin);
const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
if (url.origin !== publicOrigin.replace(/\/$/, "") ||
    (url.protocol !== "https:" && !(loopback && url.protocol === "http:"))) {
  throw new Error("Specify an HTTPS origin or a loopback HTTP origin for local testing");
}

const config = JSON.parse(readFileSync(new URL("./wrangler.jsonc", import.meta.url), "utf8"));
const resolvePath = (path) => fileURLToPath(new URL(path, import.meta.url));
config.main = resolvePath(config.main);
config.vars.OSAI_FORUM_URL = url.origin;
for (const container of config.containers) {
  container.image = resolvePath(container.image);
  container.image_build_context = resolvePath(container.image_build_context);
  container.image_vars = { OSAI_FORUM_URL: url.origin };
}

writeFileSync(destination, JSON.stringify(config, null, 2) + "\n", { flag: "wx" });
