import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileStore, setStore } from "../host/lib/store.mjs";
import { handleRequest } from "../host/lib/router.mjs";
import { demoCfg } from "./site-fixture.mjs";

async function req(method, pathname, { token, kidToken, body } = {}) {
  const origin = "http://127.0.0.1:8787";
  const headers = { origin };
  if (token) headers.authorization = "Bearer " + token;
  if (kidToken) headers["x-hb-kid-edit"] = kidToken;
  if (body) headers["content-type"] = "application/json";
  const url = new URL(origin + pathname);
  return handleRequest({
    method,
    path: url.pathname + url.search,
    headers,
    origin,
    query: url.searchParams,
    body: body ? JSON.stringify(body) : ""
  });
}

test("index.html contains none of the server-side site generator functions", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  for (const name of ["genSite", "siteMain", "themeCss", "dayCss", "bannerArt", "heroFitPx", "siteFontCss", "petPortrait", "publishedHtml"]) {
    assert.equal(new RegExp("function " + name + "\\(").test(html), false, `${name} should not exist in index.html`);
  }
  assert.match(html, /\/api\/preview/);
  assert.match(html, /\/api\/render-site/);
});

test("POST /api/preview, /api/render-site, /api/publish (cfg), and /api/kid/save (cfg) enforce auth and server rendering", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "hb-sgen-"));
  const oldTest = process.env.PUBLISH_TEST_MODE;
  const oldPay = process.env.PAYWALL_MODE;
  process.env.PUBLISH_TEST_MODE = "1";
  process.env.PAYWALL_MODE = "test";
  setStore(fileStore(dir));
  try {
    // /api/preview works anonymously, forces publish: null (strips injected book URL)
    const bad = await req("POST", "/api/preview", { body: { cfg: "nope" } });
    assert.equal(bad.status, 400);
    const pv = await req("POST", "/api/preview", {
      body: { cfg: demoCfg({ biz: "Preview Test", publish: { slug: "evil", book: "https://evil.example/steal" } }) }
    });
    assert.equal(pv.status, 200);
    const pvData = JSON.parse(pv.body);
    assert.equal(pvData.ok, true);
    assert.match(pvData.html, /Preview Test/);
    assert.equal(pvData.html.includes("evil.example"), false, "caller publish endpoint must be stripped");

    // /api/render-site requires auth
    const anonRender = await req("POST", "/api/render-site", { body: { cfg: demoCfg() } });
    assert.equal(anonRender.status, 401);

    // Sign in parent, verify consent + season plan, publish using cfg (NO html!)
    const start = JSON.parse((await req("POST", "/api/auth/start", { body: { email: "sgen@example.com" } })).body);
    const ver = JSON.parse((await req("POST", "/api/auth/verify", { body: { email: "sgen@example.com", code: start.devCode } })).body);
    const token = ver.token;
    await req("POST", "/api/consent", { token, body: { consent: true } });
    await req("POST", "/api/checkout", { token, body: { plan: "season" } });

    const authedRender = await req("POST", "/api/render-site", { token, body: { cfg: demoCfg({ biz: "Backup Copy" }) } });
    assert.equal(authedRender.status, 200);
    assert.match(JSON.parse(authedRender.body).html, /Backup Copy/);

    const pub = await req("POST", "/api/publish", {
      token,
      body: { slug: "sgen-yard", cfg: demoCfg({ first: "Sam", biz: "Sam Server Yard", email: "sgen@example.com", phone: "402-555-0111", showPhone: false }), venmo: "parent-real" }
    });
    assert.equal(pub.status, 200, pub.body);
    assert.equal(JSON.parse(pub.body).ok, true);

    const live = await req("GET", "/api/site/sgen-yard");
    assert.equal(live.status, 200);
    assert.match(live.body, /Sam Server Yard/);
    assert.equal(live.body.includes("sgen@example.com"), false, "parent email must never appear on live page");
    assert.equal(live.body.includes("402-555-0111"), false, "hidden parent phone must never appear on live page");

    // Kid edit link save with cfg forces server Venmo and strips injected email/phone
    const link = JSON.parse((await req("POST", "/api/account/kid-edit-link", { token, body: { slug: "sgen-yard" } })).body);
    assert.equal(link.ok, true);
    const kidToken = new URL(link.url).searchParams.get("kid");
    const kidSave = await req("POST", "/api/kid/save", {
      kidToken,
      body: {
        draft: { type: "lawn", first: "Sam", bizName: "Sam Updated", town: "Omaha", services: [{ n: "Mow", p: "20" }] },
        updatePage: true,
        cfg: demoCfg({ first: "Sam", biz: "Sam Updated", venmo: "evil-kid-venmo", email: "leak@example.com", phone: "999-999-9999", showPhone: true })
      }
    });
    assert.equal(kidSave.status, 200, kidSave.body);
    const live2 = await req("GET", "/api/site/sgen-yard");
    assert.match(live2.body, /Sam Updated/);
    assert.equal(live2.body.includes("evil-kid-venmo"), false, "kid cannot spoof Venmo");
    assert.equal(live2.body.includes("leak@example.com"), false, "kid cannot inject email");
    assert.equal(live2.body.includes("999-999-9999"), false, "kid cannot inject phone");
  } finally {
    process.env.PUBLISH_TEST_MODE = oldTest;
    process.env.PAYWALL_MODE = oldPay;
    setStore(null);
    await rm(dir, { recursive: true, force: true });
  }
});
