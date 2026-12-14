// Weak points closed on December 14, 2026: a published page's build must not
// expire, two devices must not silently overwrite each other's edits, and the
// operator must see when email or the daily job stops working.
import { mkdtemp, readFile, rm, writeFile } from "fs/promises";
import { tmpdir } from "os";
import path from "path";
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "crypto";
import { PGlite } from "@electric-sql/pglite";
import { fileStore, setStore } from "../host/lib/store.mjs";
import { postgresStore, SCHEMA } from "../host/lib/postgres-store.mjs";
import { handleRequest, systemHealth } from "../host/lib/router.mjs";

let dir;
test.beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "hb-weak-"));
  setStore(fileStore(dir));
  process.env.PUBLISH_TEST_MODE = "1";
  process.env.PAYWALL_MODE = "test";
  process.env.ADMIN_SECRET = "test-admin-secret";
  process.env.PUBLIC_ORIGIN = "http://sites.test";
});
test.afterEach(async () => { await rm(dir, { recursive: true, force: true }); });

const sha = (v) => createHash("sha256").update(String(v)).digest("hex");
let ip = 1;
function call(method, p, { body, token, headers } = {}) {
  return handleRequest({
    method, path: p,
    headers: { origin: "http://sites.test", "x-forwarded-for": "198.51.100." + (ip++ % 250), authorization: token ? "Bearer " + token : "", ...(headers || {}) },
    body: body ? JSON.stringify(body) : "",
    origin: "http://sites.test",
    query: new URL("http://sites.test" + p).searchParams
  });
}
const json = async (pending) => { const res = await pending; return { status: res.status, body: JSON.parse(res.body || "{}") }; };
async function family(email) {
  const start = await json(call("POST", "/api/auth/start", { body: { email } }));
  const verify = await json(call("POST", "/api/auth/verify", { body: { email, code: start.body.devCode } }));
  await call("POST", "/api/consent", { token: verify.body.token, body: { consent: true } });
  const id = (await readFile(path.join(dir, "email", sha(email)), "utf8")).trim();
  return { token: verify.body.token, id, file: path.join(dir, "accounts", id + ".json") };
}
const page = (first, biz) => `<!DOCTYPE html><html><head><title>${biz}</title></head><body><!-- hb-public --><h1>${biz}</h1><script>window.__C=${JSON.stringify({ first, biz, inbox: null })};</script></body></html>`;
const age = async (code, days) => {
  const file = path.join(dir, "drafts", code + ".json");
  const rec = JSON.parse(await readFile(file, "utf8"));
  rec.updatedAt = new Date(Date.now() - days * 864e5).toISOString();
  await writeFile(file, JSON.stringify(rec));
};

test("the build behind a published page outlives the 90-day draft limit; an unpublished one does not", async () => {
  const f = await family("year-plan@example.com");
  const live = await json(call("POST", "/api/draft", { token: f.token, body: { draft: { first: "Ava", bizName: "Ava's Dog Walks" } } }));
  await call("POST", "/api/publish", { token: f.token, body: { slug: "ava-dogs", html: page("Ava", "Ava's Dog Walks"), draftCode: live.body.code } });
  const loose = await json(call("POST", "/api/draft", { token: f.token, body: { draft: { first: "Ben", bizName: "Ben's Snow" } } }));
  await age(live.body.code, 200);
  await age(loose.body.code, 200);
  const acctFile = JSON.parse(await readFile(f.file, "utf8"));
  for (const code of Object.keys(acctFile.builds)) acctFile.builds[code].at = new Date(Date.now() - 200 * 864e5).toISOString();
  await writeFile(f.file, JSON.stringify(acctFile));
  assert.equal((await json(call("GET", "/api/draft/" + live.body.code, { token: f.token }))).body.ok, true, "month seven of a year plan: still editable");
  assert.equal((await json(call("GET", "/api/draft/" + loose.body.code, { token: f.token }))).status, 404);
  const acct = await json(call("GET", "/api/account", { token: f.token }));
  assert.deepEqual(acct.body.builds.map((b) => b.kid), ["Ava"]);
  assert.equal(acct.body.sites[0].buildCode, live.body.code);
  // The daily sweep keeps it too.
  await call("GET", "/api/cron/renewals", { headers: { authorization: "Bearer test-admin-secret" } });
  assert.ok(JSON.parse(await readFile(path.join(dir, "drafts", live.body.code + ".json"), "utf8")));
  // A renamed page keeps its build.
  const renamed = await json(call("POST", "/api/slug", { token: f.token, body: { from: "ava-dogs", slug: "ava-walks" } }));
  assert.equal(renamed.body.ok, true);
  assert.equal((await json(call("GET", "/api/draft/" + live.body.code, { token: f.token }))).body.ok, true, "the pin follows the new address");
  // Deleting the account removes it.
  await call("DELETE", "/api/account", { token: f.token });
  await assert.rejects(readFile(path.join(dir, "drafts", live.body.code + ".json"), "utf8"));
});

test("PostgreSQL sweep keeps a page's build and removes an old loose draft in one statement", async () => {
  const db = new PGlite();
  try {
    await db.exec(SCHEMA);
    const s = postgresStore("unused", { query: (sql, args) => db.query(sql, args), on() {} });
    const put = (key, value, days) => db.query("INSERT INTO hb_kv(key,value,updated_at) VALUES($1,$2,now() - $3::interval)", [key, value, days + " days"]);
    await put("drafts/pinned01.json", JSON.stringify({ accountId: "a1", pageSlug: "ava-dogs", draft: {} }), 200);
    await put("drafts/loose001.json", JSON.stringify({ accountId: "a1", draft: {} }), 200);
    await put("drafts/foreign1.json", JSON.stringify({ accountId: "b2", pageSlug: "ava-dogs", draft: {} }), 200);
    await put("pages/ava-dogs.json", JSON.stringify({ slug: "ava-dogs", accountId: "a1", draftCode: "pinned01" }), 200);
    await put("pages/ava-dogs.html", "<html>not json</html>", 200);
    await s.sweep({ keepFrom: "2026-01-01" });
    assert.deepEqual((await s.list("drafts/")), ["drafts/pinned01.json"]);
  } finally { await db.close(); }
});

test("a save based on an older copy is refused with the newer version; force or no version still saves", async () => {
  const f = await family("two-devices@example.com");
  const first = await json(call("POST", "/api/draft", { token: f.token, body: { draft: { first: "Ava", bizName: "One" } } }));
  assert.ok(first.body.updatedAt, "saves report their version");
  const code = first.body.code, base = first.body.updatedAt;
  await new Promise((r) => setTimeout(r, 5));
  const phone = await json(call("POST", "/api/draft", { token: f.token, body: { code, base, draft: { first: "Ava", bizName: "Phone edit" } } }));
  assert.equal(phone.body.ok, true);
  const tablet = await json(call("POST", "/api/draft", { token: f.token, body: { code, base, draft: { first: "Ava", bizName: "Stale tablet" } } }));
  assert.equal(tablet.status, 409);
  assert.equal(tablet.body.error, "stale");
  assert.equal(tablet.body.draft.bizName, "Phone edit", "the newer version comes back to choose from");
  assert.equal((await json(call("GET", "/api/draft/" + code, { token: f.token }))).body.draft.bizName, "Phone edit", "nothing was overwritten");
  const forced = await json(call("POST", "/api/draft", { token: f.token, body: { code, base, force: true, draft: { first: "Ava", bizName: "Tablet wins" } } }));
  assert.equal(forced.body.ok, true);
  const legacy = await json(call("POST", "/api/draft", { token: f.token, body: { code, draft: { first: "Ava", bizName: "Old app" } } }));
  assert.equal(legacy.body.ok, true, "an older app that sends no version still saves");
  const current = await json(call("POST", "/api/draft", { token: f.token, body: { code, base: legacy.body.updatedAt, draft: { first: "Ava", bizName: "Up to date" } } }));
  assert.equal(current.body.ok, true);
});

test("the admin view says when email is failing or the daily job has not run", async () => {
  const store = fileStore(dir);
  let health = await systemHealth();
  assert.ok(health.problems.some((p) => /daily renewal and cleanup job has not run/.test(p)));
  await call("GET", "/api/cron/renewals", { headers: { authorization: "Bearer test-admin-secret" } });
  health = await systemHealth();
  assert.deepEqual(health.problems, []);
  await store.put("mailqueue/" + "a".repeat(40) + ".json", JSON.stringify({ to: "x@example.com", attempts: 3, createdAt: Date.now() - 5 * 3600000 }));
  health = await systemHealth();
  assert.ok(health.problems.some((p) => /1 email has failed to send/.test(p)));
  assert.ok(health.problems.some((p) => /waited 5 hours/.test(p)));
  process.env.PUBLISH_TEST_MODE = "0";
  const saved = { key: process.env.RESEND_API_KEY, from: process.env.BOOKING_FROM };
  delete process.env.RESEND_API_KEY;
  try { assert.ok((await systemHealth()).problems.some((p) => /Email is not configured/.test(p))); }
  finally { process.env.PUBLISH_TEST_MODE = "1"; if (saved.key) process.env.RESEND_API_KEY = saved.key; }
  const res = await handleRequest({ method: "POST", path: "/admin/login", headers: { origin: "http://sites.test", "x-forwarded-for": "203.0.113.9" }, body: "secret=test-admin-secret", origin: "http://sites.test", query: new URLSearchParams() });
  const cookie = res.headers["set-cookie"].split(";")[0];
  const dash = await call("GET", "/admin", { headers: { cookie } });
  assert.match(dash.body, /Needs attention/);
  assert.match(dash.body, /failed to send/);
});

test("the builder handles edit conflicts, a wrong sign-in email, and many kids on the account", async () => {
  const src = await readFile(new URL("../index.html", import.meta.url), "utf8");
  assert.match(src, /function handleDraftConflict\(data\)/);
  assert.match(src, /Open the newer version/);
  assert.match(src, /Keep this device’s version/);
  assert.match(src, /if\(code&&base\)body\.base=base;/, "saves say which version they started from");
  assert.match(src, /id="acctOtherEmail"|hint\.id="acctOtherEmail"/, "an empty account suggests a different email");
  assert.match(src, /jump\.className="kid-jump"/, "three or more kids get a jump list");
});

test("a booking request nobody answers gets one reminder to the parent after a day", async () => {
  const f = await family("busy-parent@example.com");
  await call("POST", "/api/publish", { token: f.token, body: { slug: "ava-dogs", html: page("Ava", "Ava's Dog Walks") } });
  const start = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(Date.now() + 5 * 864e5)) + "T16:00";
  for (const name of ["Pat Neighbor", "Lee Neighbor"]) {
    const b = await json(call("POST", "/api/book", { body: { slug: "ava-dogs", name, contact: name.split(" ")[0].toLowerCase() + "@example.com", service: "Dog walk", when: "Saturday", address: "1 Elm", start, t: 5000 } }));
    assert.equal(b.body.ok, true);
  }
  const reqFile = path.join(dir, "requests", f.id + ".json");
  const cron = () => json(call("GET", "/api/cron/renewals", { headers: { authorization: "Bearer test-admin-secret" } }));
  const nudges = async () => (await json(call("GET", "/api/test/outbox?email=busy-parent%40example.com"))).body.messages.filter((m) => /waiting for your reply/.test(m.subject));
  await cron();
  assert.equal((await nudges()).length, 0, "nothing on the first day");
  let rows = JSON.parse(await readFile(reqFile, "utf8"));
  rows[0].createdAt = rows[1].createdAt = new Date(Date.now() - 30 * 3600000).toISOString();
  rows[1].status = "confirmed";
  await writeFile(reqFile, JSON.stringify(rows));
  const ran = await cron();
  assert.ok(ran.body.due.some((d) => d.kind === "waiting-requests" && d.count === 1));
  const sent = await nudges();
  assert.equal(sent.length, 1);
  assert.equal(sent[0].subject, "A booking request is waiting for your reply");
  assert.match(sent[0].text, /Dog walk/);
  assert.match(sent[0].text, /\/api\/job\/[a-f0-9]+/);
  assert.equal(sent[0].text.includes("Lee"), false, "an answered request is not mentioned");
  await cron();
  assert.equal((await nudges()).length, 1, "each request is reminded about once");
});
