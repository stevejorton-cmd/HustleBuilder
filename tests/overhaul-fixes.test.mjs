import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import vm from "node:vm";
import { fileStore, setStore, store } from "../host/lib/store.mjs";
import { handleRequest } from "../host/lib/router.mjs";
import { checkSlug } from "../host/lib/moderate.mjs";

const indexSource = await readFile(new URL("../index.html", import.meta.url), "utf8");
const demoSnow = await readFile(new URL("../host/demo/taylor-snow.html", import.meta.url), "utf8");
const demoFall = await readFile(new URL("../host/demo/taylor-fall.html", import.meta.url), "utf8");

let dir;
test.beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "hb-overhaul-"));
  setStore(fileStore(dir));
  process.env.PUBLISH_TEST_MODE = "1";
  process.env.PAYWALL_MODE = "test";
  process.env.PUBLIC_ORIGIN = "http://sites.test";
});
test.afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

function call(method, urlPath, { body, token, headers, origin } = {}) {
  const o = origin || "http://sites.test";
  return handleRequest({
    method,
    path: urlPath,
    headers: {
      origin: o,
      authorization: token ? "Bearer " + token : "",
      ...(headers || {})
    },
    body: body != null ? (typeof body === "string" ? body : JSON.stringify(body)) : "",
    origin: o,
    query: new URL(o + urlPath).searchParams
  });
}

async function signIn(email, extra = {}) {
  const start = await call("POST", "/api/auth/start", { body: { email, ...extra } });
  const startData = JSON.parse(start.body);
  assert.equal(startData.ok, true);
  const ver = await call("POST", "/api/auth/verify", { body: { email, code: startData.devCode } });
  const verData = JSON.parse(ver.body);
  assert.equal(verData.ok, true);
  return { token: verData.token, devCode: startData.devCode, devLink: startData.devLink };
}

function samplePage(title) {
  return `<!DOCTYPE html><html><head><title>${title}</title></head><body><!-- hb-public --><h1>${title}</h1></body></html>`;
}

test("one-tap sign-in link preserves draft code in redirect target", async () => {
  const start = await call("POST", "/api/auth/start", { body: { email: "parent@example.com", draft: "8p36x4em" } });
  const data = JSON.parse(start.body);
  assert.equal(data.ok, true);
  assert.ok(data.devLink, "devLink issued in test mode");
  const tokenPath = new URL(data.devLink).pathname;

  const getPage = await call("GET", tokenPath);
  assert.equal(getPage.status, 200);
  assert.match(getPage.headers["content-security-policy"] || "", /default-src 'none'/);

  const postLink = await call("POST", tokenPath);
  assert.equal(postLink.status, 303);
  assert.equal(postLink.headers.location, "/?draft=8p36x4em&signedin=1");

  // Without a draft code, redirects to /?account=1&signedin=1 as before
  const start2 = await call("POST", "/api/auth/start", { body: { email: "parent2@example.com" } });
  const link2 = new URL(JSON.parse(start2.body).devLink).pathname;
  const postLink2 = await call("POST", link2);
  assert.equal(postLink2.status, 303);
  assert.equal(postLink2.headers.location, "/?account=1&signedin=1");
});

test("GET /api/draft/:code returns pageSlug to owner and 404 to unauthenticated or other parents", async () => {
  const { token } = await signIn("owner@example.com");
  await call("POST", "/api/consent", { token, body: { consent: true } });
  const d = JSON.parse((await call("POST", "/api/draft", {
    token,
    body: { draft: { first: "Will", bizName: "The Lawn Ranger", type: "both", town: "Lincoln" } }
  })).body);
  assert.equal(d.ok, true);
  await call("POST", "/api/publish", { token, body: { slug: "will-lawn-ranger", html: samplePage("Will"), draftCode: d.code } });

  // Unauthenticated -> 404 (no existence oracle)
  const anon = await call("GET", "/api/draft/" + d.code);
  assert.equal(anon.status, 404);

  // Other parent -> 404
  const other = await signIn("other@example.com");
  const wrong = await call("GET", "/api/draft/" + d.code, { token: other.token });
  assert.equal(wrong.status, 404);

  // Owner -> 200 with pageSlug
  const own = await call("GET", "/api/draft/" + d.code, { token });
  assert.equal(own.status, 200);
  const ownData = JSON.parse(own.body);
  assert.equal(ownData.ok, true);
  assert.equal(ownData.pageSlug, "will-lawn-ranger");

  // /api/me also returns builds list for immediate kid bar hydration
  const me = JSON.parse((await call("GET", "/api/me", { token })).body);
  assert.equal(me.ok, true);
  assert.ok(Array.isArray(me.builds) && me.builds.some((b) => b.code === d.code && b.slug === "will-lawn-ranger"));
});

test("case-insensitive account/login/signin routes redirect to /?account=1", async () => {
  for (const p of ["/api/site/account", "/api/site/Account", "/api/site/ACCOUNT", "/api/site/login", "/api/site/Login", "/api/site/signin", "/api/site/SignIn"]) {
    const res = await call("GET", p);
    assert.equal(res.status, 302, `${p} should redirect`);
    assert.equal(res.headers.location, "/?account=1");
  }
});

test("reserved slugs block retention, signin, and calendar", () => {
  for (const s of ["retention", "signin", "calendar", "account", "login", "privacy", "terms", "security"]) {
    const msg = checkSlug(s);
    assert.ok(msg, `${s} must be reserved`);
  }
});

test("POST /api/slug rename migrates prior booking requests and deduplicates formerSlugs", async () => {
  const { token } = await signIn("rename@example.com");
  await call("POST", "/api/consent", { token, body: { consent: true } });
  await call("POST", "/api/publish", { token, body: { slug: "old-yard", html: samplePage("Old Yard") } });

  const future = new Date(Date.now() + 4 * 864e5).toISOString().slice(0, 10) + "T16:00";
  const booked = JSON.parse((await call("POST", "/api/book", {
    body: { slug: "old-yard", name: "Pat", contact: "pat@example.com", service: "Mow", when: "Next week", address: "12 Oak", start: future, t: 5000 }
  })).body);
  assert.equal(booked.ok, true);

  const ren = JSON.parse((await call("POST", "/api/slug", { token, body: { from: "old-yard", slug: "new-yard" } })).body);
  assert.equal(ren.ok, true);
  assert.equal(ren.slug, "new-yard");

  const acct = JSON.parse((await call("GET", "/api/account", { token })).body);
  const site = acct.sites.find((s) => s.slug === "new-yard");
  assert.ok(site, "renamed site present");
  assert.equal(site.requests.length, 1, "booking request migrated to new slug");
  assert.equal(site.requests[0].firstName, "Pat");
});

test("OTP brute-force lockout invalidates the active one-tap sign-in link", async () => {
  const start = JSON.parse((await call("POST", "/api/auth/start", { body: { email: "lockout@example.com" } })).body);
  const linkPath = new URL(start.devLink).pathname;

  for (let i = 0; i < 9; i++) {
    await call("POST", "/api/auth/verify", { body: { email: "lockout@example.com", code: "000000" } });
  }
  // Now the one-tap sign-in link must also be invalidated
  const postLink = await call("POST", linkPath);
  assert.equal(postLink.status, 404);
});

test("serveSlug uses req.origin in CSP when PUBLIC_ORIGIN is unset", async () => {
  const prevOrigin = process.env.PUBLIC_ORIGIN;
  delete process.env.PUBLIC_ORIGIN;
  try {
    const previewOrigin = "https://preview-abc.vercel.app";
    const { token } = await signIn("preview@example.com");
    await call("POST", "/api/consent", { token, body: { consent: true }, origin: previewOrigin });
    await call("POST", "/api/publish", { token, body: { slug: "preview-kid", html: samplePage("Preview Kid") }, origin: previewOrigin });
    const siteRes = await call("GET", "/api/site/preview-kid", { origin: previewOrigin });
    assert.equal(siteRes.status, 200);
    assert.match(siteRes.headers["content-security-policy"] || "", /connect-src https:\/\/preview-abc\.vercel\.app\/api\/book/);
  } finally {
    process.env.PUBLIC_ORIGIN = prevOrigin;
  }
});

test("playtest redemption uses canonical email to prevent Gmail dot/plus alias double redemption", async () => {
  const s1 = await signIn("Parent.One+first@gmail.com");
  const r1 = JSON.parse((await call("POST", "/api/playtest", { token: s1.token, body: { code: "FAMILYTEST", consent: true } })).body);
  assert.equal(r1.ok, true);

  // Separate account using a Gmail dot/plus alias of the same mailbox must be blocked
  const s2 = await signIn("parentone+second@gmail.com");
  const r2 = JSON.parse((await call("POST", "/api/playtest", { token: s2.token, body: { code: "FAMILYTEST", consent: true } })).body);
  assert.equal(r2.ok, false);
  assert.equal(r2.error, "already");
});

test("shell legal pages include strict Content-Security-Policy header", async () => {
  for (const p of ["/api/site/privacy", "/api/site/terms", "/api/site/security", "/api/site/retention"]) {
    const res = await call("GET", p);
    assert.equal(res.status, 200);
    const csp = res.headers["content-security-policy"] || "";
    assert.match(csp, /default-src 'none'/);
    assert.match(csp, /frame-ancestors 'none'/);
  }
});

test("visual overhaul removes blocky polygon bricks, skewed bars, and hazard caution tape", () => {
  assert.doesNotMatch(indexSource, /clip-path:\s*polygon\(/i, "no slanted polygon brick clip-paths in index.html");
  assert.doesNotMatch(indexSource, /skewX\(/i, "no skewed bars in index.html");
  assert.doesNotMatch(demoSnow, /repeating-linear-gradient/i, "no hazard stripes in taylor-snow.html");
  assert.doesNotMatch(demoFall, /repeating-linear-gradient/i, "no hazard stripes in taylor-fall.html");

  // Dynamic luminance-based contrast helper works across all palettes
  const m = indexSource.match(/function accentInkFor\([\s\S]*?\n\}/);
  assert.ok(m, "accentInkFor helper exists");
  const ctx = vm.createContext({});
  vm.runInContext(m[0], ctx);
  assert.equal(ctx.accentInkFor("#CF4335"), "#FFFFFF", "mower red uses crisp white text");
  assert.equal(ctx.accentInkFor("#245B45"), "#FFFFFF", "forest green uses crisp white text");
  assert.equal(ctx.accentInkFor("#F59E0B"), "#11181F", "bright amber uses dark ink");
  assert.equal(ctx.accentInkFor("#FACC15"), "#11181F", "bright yellow uses dark ink");
});
