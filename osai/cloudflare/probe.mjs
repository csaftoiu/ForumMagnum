import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";

const [publicOrigin] = process.argv.slice(2);
if (!publicOrigin || process.argv.length !== 3) {
  throw new Error("Usage: node probe.mjs PUBLIC_ORIGIN");
}
const origin = new URL(publicOrigin);
assert.equal(publicOrigin.replace(/\/$/, ""), origin.origin, "Expected an origin");

async function read(path) {
  const started = performance.now();
  const response = await fetch(new URL(path, origin), {
    redirect: "error",
    signal: AbortSignal.timeout(90_000),
    headers: { "Cache-Control": "no-cache" },
  });
  assert.equal(response.status, 200, path);
  const slot = response.headers.get("X-Forum-Replica");
  assert.match(slot ?? "", /^[1-3]$/);
  if (path === "/") {
    assert.match(response.headers.get("Content-Type") ?? "", /^text\/html(?:;|$)/i);
    const html = await response.text();
    assert.ok(html.includes('window.publicInstanceSettings = '), "ForumMagnum bootstrap is missing");
    assert.ok(html.includes('"title":"OSAI Defenders"'), "OSAI forum title is missing");
    assert.ok(html.includes(`"siteUrl":${JSON.stringify(origin.origin)}`), "Homepage site URL did not match");
  } else {
    await response.arrayBuffer();
  }
  return { slot, ms: Math.round(performance.now() - started) };
}

const initial = await read("/api/health");
assert.equal(initial.slot, "1", "Run against a quiet deployment");
const seen = new Set([initial.slot]);
for (let wave = 1; wave <= 3 && seen.size < 3; wave++) {
  const results = await Promise.all(Array.from({ length: 12 }, () => read("/")));
  const counts = {};
  for (const { slot } of results) {
    counts[slot] = (counts[slot] ?? 0) + 1;
    seen.add(slot);
  }
  console.log(`Read wave ${wave}: replica counts ${JSON.stringify(counts)}, longest ${Math.max(...results.map(({ ms }) => ms))} ms`);
}
const repacked = await read("/api/health");
assert.equal(repacked.slot, "1", "After the burst, traffic should pack back to replica 1");
assert.equal(seen.size, 3, "This burst did not overlap enough to exercise all three replicas");
console.log("All three replicas served reads, and the next request returned to replica 1.");
