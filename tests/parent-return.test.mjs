// A parent who set up a kid's page must be able to get back into the account
// easily: on the kid's device, on their own phone, from any email.
import { mkdtemp, readFile, rm, writeFile } from "fs/promises";
import { tmpdir } from "os";
import path from "path";
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "crypto";
import { fileStore, setStore } from "../host/lib/store.mjs";
import { handleRequest, MAX_SESSIONS } from "../host/lib/router.mjs";

let dir;
test.beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "hb-return-"));
  setStore(fileStore(dir));
  process.env.PUBLISH_TEST_MODE = "1";
  process.env.PAYWALL_MODE = "test";
  process.env.ADMIN_SECRET = "test-admin-secret";
  process.env.PUBLIC_ORIGIN = "http://sites.test";
});
test.afterEach(async () => { await rm(dir, { recursive: true, force: true }); });

const sha = (v) => createHash("sha256").update(String(v)).digest("hex");
let ip = 1;
function call(method, p, { body, token, headers, raw, cookie } = {}) {
  return handleRequest({
    method, path: p,
    headers: { origin: "http://sites.test", "x-forwarded-for": "198.51.100." + (ip++ % 250), authorization: token ? "Bearer " + token : "", ...(cookie ? { cookie: "hb_session=" + cookie } : {}), ...(headers || {}) },
    body: raw != null ? raw : (body ? JSON.stringify(body) : ""),
    origin: "http://sites.test",
    query: new URL("http://sites.test" + p).searchParams
  });
}
const json = async (res) => ({ status: res.status, headers: res.headers, body: JSON.parse(res.body || "{}") });
const accountOf = async (email) => {
  const id = (await readFile(path.join(dir, "email", sha(email)), "utf8")).trim();
  return { id, file: path.join(dir, "accounts", id + ".json"), data: JSON.parse(await readFile(path.join(dir, "accounts", id + ".json"), "utf8")) };
};
async function signIn(email) {
  const start = await json(await call("POST", "/api/auth/start", { body: { email } }));
  assert.equal(start.body.ok, true);
  const verify = await json(await call("POST", "/api/auth/verify", { body: { email, code: start.body.devCode } }));
  assert.equal(verify.body.ok, true);
  return verify.body.token;
}
const meStatus = async (token) => (await call("GET", "/api/me", { cookie: token })).status;
const outbox = async (email) => (await json(await call("GET", "/api/test/outbox?email=" + encodeURIComponent(email)))).body.messages;

test("signing in on a second device keeps the first device signed in", async () => {
  const email = "two-devices@example.com";
  const tablet = await signIn(email);
  const phone = await signIn(email);
  assert.notEqual(tablet, phone);
  assert.equal(await meStatus(tablet), 200, "the kid's tablet stays signed in");
  assert.equal(await meStatus(phone), 200);
  const { data } = await accountOf(email);
  assert.equal(data.sessions.length, 2);
  assert.equal(data.tokenHash, sha(phone), "the newest session is still mirrored for older code");
});

test("sign out ends only this device; 'everywhere' ends them all", async () => {
  const email = "signout@example.com";
  const a = await signIn(email), b = await signIn(email), c = await signIn(email);
  const out = await json(await call("POST", "/api/auth/logout", { cookie: b, body: {} }));
  assert.equal(out.body.ok, true);
  assert.match(out.headers["set-cookie"], /Max-Age=0/);
  assert.equal(await meStatus(b), 401);
  assert.equal(await meStatus(a), 200);
  assert.equal(await meStatus(c), 200);
  await call("POST", "/api/auth/logout", { cookie: a, body: { everywhere: true } });
  assert.equal(await meStatus(a), 401);
  assert.equal(await meStatus(c), 401);
  const { data } = await accountOf(email);
  assert.deepEqual(data.sessions, []);
  assert.equal(data.tokenHash, "");
  assert.deepEqual(await fileStore(dir).list("tokens/"), []);
});

test("old devices drop off after the session limit, and expired sessions stop working", async () => {
  const email = "many@example.com";
  const tokens = [];
  const store = fileStore(dir);
  for (let i = 0; i < MAX_SESSIONS + 2; i++) {
    // Five codes a day per email is the real limit; clear the counter so
    // this test can stand in for many days of signing in.
    for (const key of await store.list("counters/")) await store.del(key);
    tokens.push(await signIn(email));
  }
  assert.equal(await meStatus(tokens[0]), 401, "the oldest device is signed out");
  assert.equal(await meStatus(tokens[1]), 401);
  assert.equal(await meStatus(tokens[2]), 200);
  assert.equal((await fileStore(dir).list("tokens/")).length, MAX_SESSIONS);
  const acct = await accountOf(email);
  acct.data.sessions = acct.data.sessions.map((s) => s.h === sha(tokens[5]) ? { ...s, exp: Date.now() - 1 } : s);
  await writeFile(acct.file, JSON.stringify(acct.data));
  assert.equal(await meStatus(tokens[5]), 401);
  assert.equal(await meStatus(tokens[6]), 200);
});

test("an account from before per-device sessions keeps its one session", async () => {
  const email = "legacy@example.com";
  const token = await signIn(email);
  const acct = await accountOf(email);
  delete acct.data.sessions; // the shape every account had before this change
  await writeFile(acct.file, JSON.stringify(acct.data));
  assert.equal(await meStatus(token), 200);
  const second = await signIn(email);
  assert.equal(await meStatus(token), 200, "the legacy session is carried into the list");
  assert.equal(await meStatus(second), 200);
});

test("deleting the account signs out every device", async () => {
  const email = "delete@example.com";
  const a = await signIn(email), b = await signIn(email);
  const del = await json(await call("DELETE", "/api/account", { cookie: a }));
  assert.equal(del.body.ok, true);
  assert.equal(await meStatus(b), 401);
  assert.deepEqual(await fileStore(dir).list("tokens/"), []);
});

test("the code email carries a one-tap sign-in link that works once", async () => {
  const email = "link@example.com";
  await signIn(email); // an existing parent, coming back
  const start = await json(await call("POST", "/api/auth/start", { body: { email } }));
  const mail = (await outbox(email)).filter((m) => m.subject === "Open your kids’ pages — Hustle Builder sign-in").pop();
  const link = new URL(start.body.devLink);
  assert.match(mail.text, new RegExp(link.pathname.replace(/\//g, "\\/")));
  assert.match(mail.html, /Open my kids’ pages/);
  // Opening the link (a mail scanner, a preview) only shows a button.
  const view = await call("GET", link.pathname);
  assert.equal(view.status, 200);
  assert.match(view.body, /li••@example\.com/);
  assert.match(view.body, /<form method="post"/);
  assert.equal(view.headers["referrer-policy"], "same-origin");
  assert.equal(view.body.includes(email), false, "the full address is not shown to whoever opens the link");
  const again = await call("GET", link.pathname);
  assert.equal(again.status, 200, "a GET does not use the link up");
  // Another site cannot submit it.
  const forged = await call("POST", link.pathname, { headers: { origin: "https://evil.example" }, raw: "" });
  assert.equal(forged.status === 403 || forged.status === 200, true);
  assert.equal(forged.headers["set-cookie"], undefined);
  // The button, from this site, signs in and lands on the account.
  const signed = await call("POST", link.pathname, { raw: "" });
  assert.equal(signed.status, 303);
  assert.equal(signed.headers.location, "/?account=1&signedin=1");
  const token = signed.headers["set-cookie"].match(/hb_session=([a-f0-9]{64})/)[1];
  assert.equal(await meStatus(token), 200);
  // Used once: the link and the code from the same email are both finished.
  const reuse = await call("POST", link.pathname, { raw: "" });
  assert.equal(reuse.status, 404);
  const code = await json(await call("POST", "/api/auth/verify", { body: { email, code: start.body.devCode } }));
  assert.equal(code.body.ok, false);
});

test("using the code finishes the link from the same email, and a new code replaces the old link", async () => {
  const email = "code-first@example.com";
  const first = await json(await call("POST", "/api/auth/start", { body: { email } }));
  const second = await json(await call("POST", "/api/auth/start", { body: { email } }));
  assert.equal((await call("GET", new URL(first.body.devLink).pathname)).status, 404, "an older link stops working once a new code is sent");
  await json(await call("POST", "/api/auth/verify", { body: { email, code: second.body.devCode } }));
  assert.equal((await call("POST", new URL(second.body.devLink).pathname, { raw: "" })).status, 404);
});

test("a link that ran out of time does nothing", async () => {
  const email = "late@example.com";
  const start = await json(await call("POST", "/api/auth/start", { body: { email } }));
  const store = fileStore(dir);
  const [key] = await store.list("signinlinks/");
  const rec = JSON.parse(await store.get(key));
  await store.put(key, JSON.stringify({ ...rec, exp: Date.now() - 1 }));
  const res = await call("POST", new URL(start.body.devLink).pathname, { raw: "" });
  assert.equal(res.status, 404);
  assert.equal(res.headers["set-cookie"], undefined);
  // The daily sweep clears it.
  await call("GET", "/api/cron/renewals", { headers: { authorization: "Bearer test-admin-secret" } });
  assert.deepEqual(await store.list("signinlinks/"), []);
  assert.equal((await call("POST", "/api/auth/link/" + "a".repeat(48), { raw: "" })).status, 404);
});

test("hustlebuilder.org/account and /login go straight to the parent account", async () => {
  for (const p of ["/api/site/account", "/api/site/login", "/api/site/signin"]) {
    const res = await call("GET", p);
    assert.equal(res.status, 302, p);
    assert.equal(res.headers.location, "/?account=1");
  }
});

test("the builder gives a parent a clear way back in", async () => {
  const src = await readFile(new URL("../index.html", import.meta.url), "utf8");
  assert.match(src, /id="acctSignIn"/, "the account screen has its own sign-in form");
  assert.match(src, /id="acctSend"/);
  assert.match(src, /id="acctVerify"/);
  assert.match(src, /class="intro-parent"><a class="link" href="\/parents">Parents: see what \$9\.99 gets you<\/a> <a class="link" href="\/\?account=1">Sign in/, "the kid intro offers a parent the price list and a sign-in");
  assert.match(src, /link\.textContent=signedIn\?"Your account":"For parents"/, "the header link becomes Your account");
  assert.match(src, /return !parent&&!\[/, "the kid intro does not pop up for a signed-in parent");
  assert.equal(src.includes('const addr=$("#webAddress"); if(addr&&pubSession()&&pubSession().slug){addr.hidden=false; setTimeout(()=>addr.scrollIntoView'), false, "account links land on the account, not the web-address box");
  // The account form does not require the publishing checkbox just to sign in.
  const handler = src.slice(src.indexOf('acctSendBtn.onclick'), src.indexOf('const acctVerifyBtn'));
  assert.equal(handler.includes("parentOwner"), false);
});

test("no builder function is declared twice", async () => {
  // A second top-level function with the same name silently replaces the first.
  // That once hid the family jobs code handler behind a new helper.
  const src = await readFile(new URL("../index.html", import.meta.url), "utf8");
  const names = [...src.matchAll(/^(?:async )?function ([A-Za-z0-9_]+)\s*\(/gm)].map((m) => m[1]);
  const counts = new Map();
  for (const name of names) counts.set(name, (counts.get(name) || 0) + 1);
  const twice = [...counts.entries()].filter(([, n]) => n > 1);
  assert.deepEqual(twice, [], "each builder function is declared once");
});
