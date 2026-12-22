import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileStore, setStore } from "../host/lib/store.mjs";
import { handleRequest } from "../host/lib/router.mjs";

async function hit(method, pathname, ip) {
  const origin = "http://127.0.0.1:8787";
  const url = new URL(origin + pathname);
  return handleRequest({
    method,
    path: url.pathname + url.search,
    query: url.searchParams,
    origin,
    headers: { origin, "x-forwarded-for": ip },
    body: method === "POST" ? JSON.stringify({ cfg: { biz: "Rate Test", first: "Sam", type: "snow" } }) : ""
  });
}

test("robots.txt blocks expanded AI/scraper bots and keeps /api and /admin disallowed", async () => {
  const res = await hit("GET", "/robots.txt", "198.51.100.1");
  assert.equal(res.status, 200);
  for (const bot of ["GPTBot", "ClaudeBot", "CCBot", "Google-Extended", "Bytespider", "PerplexityBot", "Meta-ExternalAgent", "AI2Bot", "ImagesiftBot", "YouBot", "Scrapy"]) {
    assert.match(res.body, new RegExp(`User-agent: ${bot}\\nDisallow: /`));
  }
  assert.match(res.body, /Disallow: \/api\//);
  assert.match(res.body, /Disallow: \/admin/);
});

test("GET /api/slug enforces per-IP burst rate limit (240/min) with Retry-After", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "hb-rl-"));
  const old = process.env.PUBLISH_TEST_MODE;
  process.env.PUBLISH_TEST_MODE = "1";
  setStore(fileStore(dir));
  try {
    let last;
    for (let i = 0; i < 241; i++) {
      last = await hit("GET", "/api/slug?name=ratecheck-" + i, "198.51.100.77");
      if (i < 240) assert.equal(last.status, 200, "call " + i);
    }
    assert.equal(last.status, 429);
    assert.equal(last.headers["retry-after"], "60");
    // A different IP is unaffected.
    const other = await hit("GET", "/api/slug?name=other-ip", "198.51.100.78");
    assert.equal(other.status, 200);
  } finally {
    process.env.PUBLISH_TEST_MODE = old;
    setStore(null);
    await rm(dir, { recursive: true, force: true });
  }
});
