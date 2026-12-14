// A parent may have five or more kids. Every kid's website, flyers (their
// build) and jobs must be reachable from the parent's account on any device.
import { mkdtemp, readFile, rm, writeFile } from "fs/promises";
import { tmpdir } from "os";
import path from "path";
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "crypto";
import { fileStore, setStore } from "../host/lib/store.mjs";
import { handleRequest } from "../host/lib/router.mjs";

let dir;
test.beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "hb-kids-"));
  setStore(fileStore(dir));
  process.env.PUBLISH_TEST_MODE = "1";
  process.env.PAYWALL_MODE = "test";
  process.env.ADMIN_SECRET = "test-admin-secret";
  process.env.PUBLIC_ORIGIN = "http://sites.test";
});
test.afterEach(async () => { await rm(dir, { recursive: true, force: true }); });

const sha = (v) => createHash("sha256").update(String(v)).digest("hex");
let ip = 1;
function call(method, p, { body, token } = {}) {
  return handleRequest({
    method, path: p,
    headers: { origin: "http://sites.test", "x-forwarded-for": "198.51.100." + (ip++ % 250), authorization: token ? "Bearer " + token : "" },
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
async function kid(f, first, biz, slug) {
  const d = await json(call("POST", "/api/draft", { token: f.token, body: { draft: { first, bizName: biz, type: "lawn" } } }));
  const p = await json(call("POST", "/api/publish", { token: f.token, body: { slug, html: page(first, biz), draftCode: d.body.code } }));
  assert.equal(p.body.ok, true, slug);
  return d.body.code;
}
const KIDS = [["Ava", "Ava's Dog Walks", "ava-dogs"], ["Ben", "Ben's Snow Crew", "ben-snow"], ["Cora", "Cora Car Wash", "cora-wash"], ["Dev", "Dev's Lawns", "dev-lawns"], ["Ella", "Ella Reads", "ella-reads"], ["Finn", "Finn's Odd Jobs", "finn-odd"], ["Gus", "Gus Gutters", "gus-gutters"]];

test("seven kids: the account lists every page with its kid, business, and build", async () => {
  const f = await family("seven@example.com");
  const codes = {};
  for (const [first, biz, slug] of KIDS) codes[slug] = await kid(f, first, biz, slug);
  const acct = await json(call("GET", "/api/account", { token: f.token }));
  assert.equal(acct.body.sites.length, 7);
  for (const [first, biz, slug] of KIDS) {
    const site = acct.body.sites.find((s) => s.slug === slug);
    assert.equal(site.kid, first);
    assert.equal(site.business, biz);
    assert.equal(site.buildCode, codes[slug], "each page opens its own kid's build");
  }
  assert.equal(acct.body.builds.length, 7);
  assert.deepEqual(new Set(acct.body.builds.map((b) => b.slug)), new Set(KIDS.map((k) => k[2])));
  // Each build opens on a new device for this parent.
  for (const b of acct.body.builds) {
    const d = await json(call("GET", "/api/draft/" + b.code, { token: f.token }));
    assert.equal(d.body.ok, true);
    assert.equal(d.body.draft.first, b.kid);
  }
  // My jobs offers a filter for every kid.
  const jobs = await json(call("GET", "/api/my-jobs", { token: f.token }));
  assert.equal(jobs.body.businesses.length, 7);
});

test("another family never sees these builds, and cannot attach one to its page", async () => {
  const a = await family("one@example.com");
  const codeA = await kid(a, "Ava", "Ava's Dog Walks", "ava-dogs");
  const b = await family("two@example.com");
  const p = await json(call("POST", "/api/publish", { token: b.token, body: { slug: "bea-bakes", html: page("Bea", "Bea Bakes"), draftCode: codeA } }));
  assert.equal(p.body.ok, true);
  const acctB = await json(call("GET", "/api/account", { token: b.token }));
  assert.equal(acctB.body.sites[0].buildCode, "", "someone else's draft code is not linked");
  assert.equal(acctB.body.builds.some((x) => x.code === codeA), false);
  const acctA = await json(call("GET", "/api/account", { token: a.token }));
  assert.equal(acctA.body.builds.length, 1);
  assert.equal((await json(call("GET", "/api/draft/" + codeA, { token: b.token }))).status, 404);
});

test("drafts saved before builds were tracked are found once, and older pages match by name", async () => {
  const f = await family("legacy@example.com");
  const codes = [];
  for (const [first, biz, slug] of KIDS.slice(0, 3)) codes.push(await kid(f, first, biz, slug));
  // Make the account look like it did before this change.
  const acct = JSON.parse(await readFile(f.file, "utf8"));
  delete acct.builds; delete acct.buildsIndexed;
  await writeFile(f.file, JSON.stringify(acct));
  for (const slug of ["ava-dogs", "ben-snow", "cora-wash"]) {
    const key = path.join(dir, "pages", slug + ".json");
    const meta = JSON.parse(await readFile(key, "utf8"));
    delete meta.draftCode;
    await writeFile(key, JSON.stringify(meta));
  }
  const out = await json(call("GET", "/api/account", { token: f.token }));
  assert.equal(out.body.builds.length, 3);
  for (const [i, slug] of ["ava-dogs", "ben-snow", "cora-wash"].entries()) assert.equal(out.body.sites.find((s) => s.slug === slug).buildCode, codes[i]);
  assert.equal(JSON.parse(await readFile(f.file, "utf8")).buildsIndexed, true, "the one-time index is remembered");
});

test("an empty starter draft is not listed as a kid, and builds older than 90 days drop off", async () => {
  const f = await family("tidy@example.com");
  await kid(f, "Ava", "Ava's Dog Walks", "ava-dogs");
  await json(call("POST", "/api/draft", { token: f.token, body: { draft: { first: "", bizName: "" } } }));
  const fresh = await json(call("POST", "/api/draft", { token: f.token, body: { draft: { first: "Ben", bizName: "" } } }));
  let out = await json(call("GET", "/api/account", { token: f.token }));
  assert.deepEqual(out.body.builds.map((b) => b.kid).sort(), ["Ava", "Ben"]);
  const acct = JSON.parse(await readFile(f.file, "utf8"));
  acct.builds[fresh.body.code].at = new Date(Date.now() - 91 * 864e5).toISOString();
  await writeFile(f.file, JSON.stringify(acct));
  out = await json(call("GET", "/api/account", { token: f.token }));
  assert.deepEqual(out.body.builds.map((b) => b.kid), ["Ava"]);
});

test("the builder gives every kid Edit website, Flyers and Jobs, and lists every build", async () => {
  const src = await readFile(new URL("../index.html", import.meta.url), "utf8");
  assert.match(src, /kidBtn\("Edit website"/);
  assert.match(src, /kidBtn\("Flyers"/);
  assert.match(src, /kidBtn\("Jobs"/);
  assert.match(src, /function allBuilds\(\)/);
  assert.match(src, /const list=allBuilds\(\), cur=currentDraftCode\(\);/, "the kid switcher includes builds from the account");
  assert.match(src, /if\(out\.length>=20\)break;/, "room for a build per kid page");
});

test("the builder declares each top-level function once (a second one silently replaces the first)", async () => {
  const src = await readFile(new URL("../index.html", import.meta.url), "utf8");
  const names = [...src.matchAll(/^(?:async )?function ([A-Za-z0-9_]+)\(/gm)].map((m) => m[1]);
  const dupes = names.filter((n, i) => names.indexOf(n) !== i);
  assert.deepEqual(dupes, []);
});
