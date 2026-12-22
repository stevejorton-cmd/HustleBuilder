import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileStore, setStore } from "../host/lib/store.mjs";
import { handleRequest } from "../host/lib/router.mjs";

const origin = "http://127.0.0.1:8787", school = "198.51.100.20";
async function call(method, pathname, body, { ip = school, headers = {}, token } = {}) {
  const url = new URL(origin + pathname);
  const res = await handleRequest({ method, path: url.pathname, query: url.searchParams, origin, headers: { origin, "x-forwarded-for": ip, ...(token ? { authorization: "Bearer " + token } : {}), ...headers }, body: body ? JSON.stringify(body) : "" });
  let value = {}; try { value = JSON.parse(res.body); } catch {}
  return { status: res.status, value };
}
async function withStore(run) {
  const dir = await mkdtemp(path.join(os.tmpdir(), "hb-class-")), old = { ...process.env };
  Object.assign(process.env, { PUBLISH_TEST_MODE: "1", PAYWALL_MODE: "test", PUBLIC_ORIGIN: origin });
  setStore(fileStore(dir));
  try { await run(); } finally { process.env = old; setStore(null); await rm(dir, { recursive: true, force: true }); }
}
const cfg = { type: "snow", theme: "hustle", services: [{ n: "x", p: "5" }] };
const tab = (n) => n.toString(16).padStart(16, "0");

test("30 kids on one school network can work for an hour without being blocked", () => withStore(async () => {
  const seen = {};
  const ok = (label, res) => { seen[label] = (seen[label] || 0) + 1; assert.notEqual(res.status, 429, `${label}, call ${seen[label]}`); return res; };
  // Everyone changes their look at once: 30 previews each, inside one minute.
  for (let round = 0; round < 30; round++) for (let kid = 0; kid < 30; kid++) ok("preview", await call("POST", "/api/preview", { cfg }, { headers: { "x-hb-tab": tab(kid + 1) } }));
  for (let kid = 0; kid < 30; kid++) {
    const email = `parent${kid}@example.com`, slug = `kid-${kid}-snow`;
    // Two invitations each: a typo, then the right address.
    ok("invite", await call("POST", "/api/ask", { email: `typo${kid}@example.com`, first: "Kid", biz: "Crew" }));
    ok("invite", await call("POST", "/api/ask", { email, first: "Kid", biz: "Crew" }));
    // "Send a new code" once each, so 60 sign-in emails for the room.
    ok("sign-in", await call("POST", "/api/auth/start", { email }));
    const { value: { devCode: code } } = ok("sign-in", await call("POST", "/api/auth/start", { email }));
    ok("wrong code", await call("POST", "/api/auth/verify", { email, code: "000000" }));
    const signed = ok("code", await call("POST", "/api/auth/verify", { email, code }));
    assert.ok(signed.value.token, "kid " + kid + " has a signed-in parent");
    for (const s of [slug, slug + "-a", slug + "-b"]) ok("link name", await call("GET", "/api/slug?name=" + s));
    ok("mistyped jobs code", await call("GET", "/api/my-jobs?code=aaaaaa" + String(kid).padStart(2, "0")));
    ok("mistyped jobs code", await call("GET", "/api/my-jobs?code=bbbbbb" + String(kid).padStart(2, "0")));
    for (let view = 0; view < 6; view++) ok("page view", await call("GET", "/api/site/taylor-demo"));
  }
}));

test("one inbox still gets at most five invitations and five sign-in emails a day", () => withStore(async () => {
  for (const route of ["ask", "auth/start"]) {
    const got = [];
    for (let i = 0; i < 7; i++) got.push((await call("POST", "/api/" + route, { email: "one@example.com" }, { ip: "203.0.113." + i })).status);
    assert.deepEqual(got.map((s) => s === 429), [false, false, false, false, false, true, true], route);
  }
}));

test("one address still stops at 60 invitations and 60 sign-ins a day", () => withStore(async () => {
  for (const route of ["ask", "auth/start"]) {
    let last;
    for (let i = 0; i < 61; i++) { last = await call("POST", "/api/" + route, { email: `n${i}@example.com` }); if (i < 60) assert.equal(last.status, 200, route + " " + i); }
    assert.equal(last.status, 429, route);
  }
}));

test("one runaway tab is slowed without touching the rest of the room", () => withStore(async () => {
  const ip = "198.51.100.21"; let blocked = 0;
  for (let i = 0; i < 1500; i++) if ((await call("POST", "/api/preview", { cfg }, { ip, headers: { "x-hb-tab": tab(999) } })).status === 429) blocked++;
  assert.ok(blocked >= 1300, String(blocked));
  assert.equal((await call("POST", "/api/preview", { cfg }, { ip, headers: { "x-hb-tab": tab(1000) } })).status, 200);
}));
