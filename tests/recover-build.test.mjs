import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { reconstructDraftFromPage } from "../host/lib/recover-draft.mjs";
import { handleRequest } from "../host/lib/router.mjs";
import { fileStore, setStore } from "../host/lib/store.mjs";

const samplePetHtml = `<!DOCTYPE html>
<html lang="en" data-theme="neighbor"><head><meta charset="utf-8">
<title>Sit, Stay, Play - Lincoln</title>
<!-- hb-public -->
<style>:root{--accent:#245B45}</style></head>
<body>
<header class="hero pethead"><img src="/assets/v5/pet-cat.jpg" alt=""><div class="hero-in">
<h1>Sit, Stay, Play</h1><p class="tag">Gentle pet care close to home.</p>
<p class="meta"><span>Serving Lincoln</span><span>From $12</span></p></div></header>
<section id="rates"><ul class="rates">
<li data-svc="Cat drop-in"><span class="n">Cat drop-in<small class="jd">Food, water, litter</small></span><span class="p">$12</span></li>
<li data-svc="Dog walk, 30 min"><span class="n">Dog walk, 30 min</span><span class="p">$15</span></li>
</ul></section>
<section id="petsafe"><h2>Pets I can help</h2><div class="petrow"><img alt="Cat"><img alt="Dog"></div></section>
<section id="work"><div class="work"><figure class="fig"><div class="ba"><img src="data:image/png;base64,AFTER1" alt="After"><div class="bef"><img src="data:image/png;base64,BEFORE1" alt="Before"></div></div><figcaption class="capt">Happy pup</figcaption></figure></div></section>
<section id="reviews"><div class="revs">
<div class="rev"><div class="stars" role="img" aria-label="5 out of 5 stars"></div><q>So reliable!</q><div class="rwho">Sarah</div></div>
<div class="rev"><div class="stars" role="img" aria-label="4 out of 5 stars"></div><q>Our cat loved Maryn.</q><div class="rwho">Dan</div></div>
</div></section>
<section id="promise"><h2>My promise</h2><p class="promise">Photos after every visit.</p></section>
<section id="about"><h2>Who’s behind it</h2><div class="about"><div class="mono">M</div><p>Saving up for soccer camp.</p></div></section>
<section id="contact"><h2>Contact my parent</h2><p class="small">Steve helps run this business.</p></section>
<script>window.__C=${JSON.stringify({
  first: "Maryn",
  biz: "Sit, Stay, Play",
  venmo: "parent-venmo",
  days: [false, false, true, false, true, false, true],
  sched: [0, 1, 2, 3, 4, 5, 6].map((i) => ({ on: i === 2 || i === 4 || i === 6, from: "16:00", to: "19:00" })),
  pet: true,
  theme: "neighbor",
  services: [
    { n: "Cat drop-in", p: "$12", d: "Food, water, litter" },
    { n: "Dog walk, 30 min", p: "$15" },
  ],
})};</script>
</body></html>`;

test("reconstructDraftFromPage recovers services, schedule, theme, pets, reviews, and proof", () => {
  const d = reconstructDraftFromPage(
    samplePetHtml,
    { names: { first: "Maryn", biz: "Sit, Stay, Play" }, card: { title: "Sit, Stay, Play", line: "Pet care in Lincoln. Book a day.", accent: "#245B45" }, pets: ["cat", "dog"] },
    "maryn",
    "https://hustlebuilder.org"
  );
  assert.equal(d.first, "Maryn");
  assert.equal(d.bizName, "Sit, Stay, Play");
  assert.equal(d.town, "Lincoln");
  assert.equal(d.tagline, "Gentle pet care close to home.");
  assert.equal(d.type, "pet");
  assert.deepEqual(d.pets, ["cat", "dog"]);
  assert.equal(d.theme, "neighbor");
  assert.equal(d.palette, "forest");
  assert.equal(d.look, "day");
  assert.equal(d.venmo, "parent-venmo");
  assert.equal(d.parentName, "Steve");
  assert.equal(d.promise, "Photos after every visit.");
  assert.equal(d.aboutCustom, "Saving up for soccer camp.");
  assert.equal(d.services.length, 2);
  assert.deepEqual(d.services[0], { n: "Cat drop-in", s: "Cat drop-in", p: "12", d: "Food, water, litter" });
  assert.deepEqual(d.services[1], { n: "Dog walk, 30 min", s: "Dog walk, 30 min", p: "15" });
  assert.deepEqual(d.days, [false, false, true, false, true, false, true]);
  assert.equal(d.sched[2].from, "16:00");
  assert.equal(d.sched[2].to, "19:00");
  assert.equal(d.reviews.length, 2);
  assert.equal(d.reviews[0].n, "Sarah");
  assert.equal(d.reviews[1].n, "Dan");
  assert.equal(d.reviews[1].r, 4);
  assert.equal(d.proof.length, 1);
  assert.equal(d.proof[0].cap, "Happy pup");
  assert.equal(d.siteUrl, "https://hustlebuilder.org/maryn");
  assert.equal(d.svcEdited, true);
});

test("POST /api/account/recover-build enforces ownership, recovers unlinked legacy page, and is idempotent", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "hb-rec-"));
  const oldMode = process.env.PUBLISH_TEST_MODE;
  process.env.PUBLISH_TEST_MODE = "1";
  setStore(fileStore(dir));
  const call = (method, p, { token, body } = {}) =>
    handleRequest({
      method,
      path: p,
      origin: "https://hustlebuilder.org",
      headers: { ...(token ? { authorization: "Bearer " + token } : {}), ...(body !== undefined ? { "content-type": "application/json" } : {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  const parse = (r) => ({ status: r.status, body: JSON.parse(r.body || "{}") });

  try {
    // Owner signs in & publishes a page without a draftCode (legacy page)
    const s1 = parse(await call("POST", "/api/auth/start", { body: { email: "mom@example.com" } }));
    const v1 = parse(await call("POST", "/api/auth/verify", { body: { email: "mom@example.com", code: s1.body.devCode } }));
    await call("POST", "/api/consent", { token: v1.body.token, body: { consent: true } });
    const pub = parse(await call("POST", "/api/publish", {
      token: v1.body.token,
      body: { slug: "maryn-legacy", html: samplePetHtml, cardTitle: "Sit, Stay, Play", cardLine: "Pet care in Lincoln. Book a day.", pets: ["cat", "dog"] },
    }));
    assert.equal(pub.status, 200);
    // Strip draftCode to simulate an old pre-build-tracking page
    const metaPath = path.join(dir, "pages", "maryn-legacy.json");
    const meta = JSON.parse(await readFile(metaPath, "utf8"));
    delete meta.draftCode;
    await writeFile(metaPath, JSON.stringify(meta));

    // Stranger parent cannot recover it
    const s2 = parse(await call("POST", "/api/auth/start", { body: { email: "stranger@example.com" } }));
    const v2 = parse(await call("POST", "/api/auth/verify", { body: { email: "stranger@example.com", code: s2.body.devCode } }));
    assert.equal(parse(await call("POST", "/api/account/recover-build", { body: { slug: "maryn-legacy" } })).status, 401);
    assert.equal(parse(await call("POST", "/api/account/recover-build", { token: v2.body.token, body: { slug: "maryn-legacy" } })).status, 404);

    // Owner recovers it cleanly
    const rec = parse(await call("POST", "/api/account/recover-build", { token: v1.body.token, body: { slug: "maryn-legacy" } }));
    assert.equal(rec.status, 200);
    assert.equal(rec.body.ok, true);
    assert.equal(rec.body.recovered, true);
    assert.match(rec.body.code, /^[a-z0-9]{8}$/);

    // Repeating is idempotent and returns the same buildCode
    const rec2 = parse(await call("POST", "/api/account/recover-build", { token: v1.body.token, body: { slug: "maryn-legacy" } }));
    assert.equal(rec2.body.code, rec.body.code);
    assert.equal(rec2.body.recovered, false);

    // Recovered draft is readable via GET /api/draft/:code and linked on /api/account
    const got = parse(await call("GET", "/api/draft/" + rec.body.code, { token: v1.body.token }));
    assert.equal(got.status, 200);
    assert.equal(got.body.draft.first, "Maryn");
    assert.equal(got.body.draft.services[0].p, "12");
    assert.equal(got.body.draft.theme, "neighbor");
    const acct = parse(await call("GET", "/api/account", { token: v1.body.token }));
    const site = acct.body.sites.find((s) => s.slug === "maryn-legacy");
    assert.equal(site.buildCode, rec.body.code);
  } finally {
    if (oldMode === undefined) delete process.env.PUBLISH_TEST_MODE; else process.env.PUBLISH_TEST_MODE = oldMode;
    await rm(dir, { recursive: true, force: true });
  }
});
