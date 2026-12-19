import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { handleRequest } from "../host/lib/router.mjs";
import { fileStore, setStore } from "../host/lib/store.mjs";

const pageHtml = (biz, price = "$35") =>
  `<!doctype html><html><head><title>${biz}</title></head><body><!-- hb-public --><h1>${biz}</h1><p>${price}</p><script>window.__C=${JSON.stringify({ first: "Will", biz, venmo: "mom-venmo", services: [{ n: "Driveway", p: price }], days: [false, true, true, true, true, true, false] })};</script></body></html>`;

test("kid-edit link is hashed at rest, strictly scoped to one kid, and fails closed on every parent route", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "hb-ke-"));
  const oldMode = process.env.PUBLISH_TEST_MODE;
  process.env.PUBLISH_TEST_MODE = "1";
  setStore(fileStore(dir));
  const call = (method, p, { token, kidToken, body } = {}) =>
    handleRequest({
      method,
      path: p,
      origin: "https://hustlebuilder.org",
      headers: {
        ...(token ? { authorization: "Bearer " + token } : {}),
        ...(kidToken ? { "x-hb-kid-edit": kidToken } : {}),
        ...(body !== undefined ? { "content-type": "application/json" } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  const parse = (r) => ({ status: r.status, body: JSON.parse(r.body || "{}") });

  try {
    // Parent creates family with 2 kids: Will & Maryn
    const s = parse(await call("POST", "/api/auth/start", { body: { email: "mom@example.com" } }));
    const v = parse(await call("POST", "/api/auth/verify", { body: { email: "mom@example.com", code: s.body.devCode } }));
    const parentToken = v.body.token;
    await call("POST", "/api/consent", { token: parentToken, body: { consent: true } });

    const dWill = parse(await call("POST", "/api/draft", { token: parentToken, body: { draft: { first: "Will", bizName: "Will Snow", type: "snow", venmo: "mom-venmo", phone: "402-555-0100" } } }));
    await call("POST", "/api/publish", { token: parentToken, body: { slug: "will-snow", draftCode: dWill.body.code, html: pageHtml("Will Snow"), venmo: "mom-venmo", phone: "402-555-0100", showPhone: false } });
    const dMaryn = parse(await call("POST", "/api/draft", { token: parentToken, body: { draft: { first: "Maryn", bizName: "Maryn Pets", type: "pet", venmo: "mom-venmo" } } }));
    await call("POST", "/api/publish", { token: parentToken, body: { slug: "maryn-pets", draftCode: dMaryn.body.code, html: pageHtml("Maryn Pets", "$15"), venmo: "mom-venmo" } });

    // Create a neighbor booking on Maryn's page and on Will's page
    const future = new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10) + "T16:00";
    await call("POST", "/api/book", { body: { slug: "will-snow", name: "Pat", contact: "pat@example.com", service: "Driveway", when: "Next week", address: "1 Elm", start: future, t: 5000 } });
    await call("POST", "/api/book", { body: { slug: "maryn-pets", name: "Kim", contact: "kim@example.com", service: "Dog walk", when: "Next week", address: "2 Oak", start: future, t: 5000 } });
    const allReqs = parse(await call("GET", "/api/my-jobs", { token: parentToken })).body.jobs;
    const marynJob = allReqs.find((j) => j.businessKey === "maryn-pets");
    const willJob = allReqs.find((j) => j.businessKey === "will-snow");
    assert.ok(marynJob && willJob);

    // Stranger cannot create or revoke a kid-edit link
    assert.equal(parse(await call("POST", "/api/account/kid-edit-link", { body: { slug: "will-snow" } })).status, 401);
    const s2 = parse(await call("POST", "/api/auth/start", { body: { email: "other@example.com" } }));
    const v2 = parse(await call("POST", "/api/auth/verify", { body: { email: "other@example.com", code: s2.body.devCode } }));
    assert.equal(parse(await call("POST", "/api/account/kid-edit-link", { token: v2.body.token, body: { slug: "will-snow" } })).status, 404);

    // Parent creates kid-edit link for Will ONLY
    const linkRes = parse(await call("POST", "/api/account/kid-edit-link", { token: parentToken, body: { slug: "will-snow" } }));
    assert.equal(linkRes.status, 200);
    const kidToken = new URL(linkRes.body.url).searchParams.get("kid");
    assert.match(kidToken, /^[a-f0-9]{32}$/);

    // Plaintext token MUST NOT appear in page metadata or GET /api/account
    const rawMeta = await readFile(path.join(dir, "pages", "will-snow.json"), "utf8");
    assert.equal(rawMeta.includes(kidToken), false, "token must be hashed at rest");
    const acctRes = parse(await call("GET", "/api/account", { token: parentToken }));
    assert.equal(JSON.stringify(acctRes.body).includes(kidToken), false, "token never echoed by /api/account");
    assert.equal(acctRes.body.sites.find((x) => x.slug === "will-snow").kidEditActive, true);
    assert.equal(acctRes.body.sites.find((x) => x.slug === "maryn-pets").kidEditActive, false);

    // STRICT PERMISSION MATRIX: kid token MUST get 401 on EVERY parent endpoint
    const blocked = [
      ["GET", "/api/me"],
      ["GET", "/api/account"],
      ["GET", "/api/views"],
      ["GET", "/api/gear"],
      ["GET", "/api/my-jobs"],
      ["POST", "/api/checkout", { plan: "season" }],
      ["POST", "/api/consent", { consent: true }],
      ["POST", "/api/unpublish", { slug: "will-snow" }],
      ["POST", "/api/account/pause", { slug: "will-snow" }],
      ["POST", "/api/account/resume", { slug: "will-snow" }],
      ["POST", "/api/account/delete-page", { slug: "will-snow" }],
      ["POST", "/api/account/recover-build", { slug: "will-snow" }],
      ["POST", "/api/account/kid-edit-link", { slug: "maryn-pets" }],
      ["POST", "/api/account/kid-edit-revoke", { slug: "will-snow" }],
      ["POST", "/api/publish", { slug: "will-snow", html: pageHtml("Will Snow") }],
      ["POST", "/api/slug", { slug: "will-new" }],
      ["POST", "/api/cal/reset", {}],
      ["POST", "/api/draft", { draft: { first: "Will" } }],
      ["POST", "/api/draft/rename", { code: dWill.body.code, bizName: "Hijack" }],
      ["DELETE", "/api/draft/" + dWill.body.code],
      ["GET", "/api/draft/" + dMaryn.body.code],
    ];
    for (const [m, p, b] of blocked) {
      const r = await call(m, p, { kidToken, body: b });
      const okDenied = p === "/api/draft" ? [401, 403].includes(r.status) : (m === "GET" && p.startsWith("/api/draft/")) ? [401, 403, 404].includes(r.status) : r.status === 401;
      assert.equal(okDenied, true, `expected denied status for kid token on ${m} ${p}, got ${r.status}`);
    }

    // GET /api/kid/session strips parent secrets & sibling info
    const ses = parse(await call("GET", "/api/kid/session", { kidToken }));
    assert.equal(ses.status, 200);
    assert.equal(ses.body.slug, "will-snow");
    assert.equal(ses.body.draft.venmo, "");
    assert.equal(ses.body.draft.phone, "");
    assert.equal(ses.body.draft.email, "");
    assert.equal(ses.body.hasVenmo, true);
    assert.equal(JSON.stringify(ses.body).includes("mom@example.com"), false);
    assert.equal(JSON.stringify(ses.body).includes("402-555-0100"), false);
    assert.equal(JSON.stringify(ses.body).includes("maryn-pets"), false);

    // Pause Will's page as parent, then test kid cannot unpause, hijack Venmo, or touch Maryn
    await call("POST", "/api/account/pause", { token: parentToken, body: { slug: "will-snow" } });
    const hijack = parse(await call("POST", "/api/kid/save", {
      kidToken,
      body: {
        slug: "maryn-pets",
        updatePage: true,
        html: pageHtml("Will Snow Updated", "$45"),
        draft: { first: "Will", bizName: "Will Snow Updated", type: "snow", venmo: "hacker-venmo", phone: "999-999-9999", email: "evil@evil.com", showPhone: true, services: [{ n: "Driveway", p: "45" }] },
      },
    }));
    assert.equal(hijack.status, 200);
    assert.equal(hijack.body.slug, "will-snow", "body.slug ignored");
    assert.equal(hijack.body.status, "paused", "kid cannot unpause paused page");
    const marynHtml = await readFile(path.join(dir, "pages", "maryn-pets.html"), "utf8");
    assert.equal(marynHtml.includes("Will Snow Updated"), false, "sibling page untouched");
    const willMeta = JSON.parse(await readFile(path.join(dir, "pages", "will-snow.json"), "utf8"));
    assert.equal(willMeta.status, "paused");
    const willHtml = await readFile(path.join(dir, "pages", "will-snow.html"), "utf8");
    assert.equal(willHtml.includes("hacker-venmo"), false, "Venmo spoof blocked");
    assert.equal(willHtml.includes("mom-venmo"), true, "server Venmo preserved");
    assert.equal(willHtml.includes("999-999-9999"), false, "phone spoof blocked");

    // Over-$999 prices blocked
    const steep = parse(await call("POST", "/api/kid/save", {
      kidToken,
      body: { updatePage: true, html: pageHtml("Will Snow", "$1500"), draft: { first: "Will", bizName: "Will Snow", type: "snow", services: [{ n: "Driveway", p: "1500" }] } },
    }));
    assert.equal(steep.status, 400);

    // Kid jobs: ONLY Will's jobs visible, cannot cancel Maryn's job
    const kJobs = parse(await call("GET", "/api/kid/jobs", { kidToken }));
    assert.equal(kJobs.status, 200);
    assert.equal(kJobs.body.jobs.length, 1);
    assert.equal(kJobs.body.jobs[0].businessKey, "will-snow");
    const crossCancel = parse(await call("POST", "/api/kid/jobs", { kidToken, body: { action: "ask-cancel", id: marynJob.id } }));
    assert.equal(crossCancel.status, 404);

    // Kid can log & delete their own device job, NOT a neighbor booking
    const savedDev = parse(await call("POST", "/api/kid/jobs", { kidToken, body: { id: "dev_will_1", service: "Mr. Bob walk", customer: "Mr. Bob", start: future, amount: "$20" } }));
    assert.equal(savedDev.status, 200);
    assert.equal(parse(await call("DELETE", "/api/kid/jobs", { kidToken, body: { id: "dev_will_1" } })).status, 200);
    assert.equal([403, 404, 409].includes(parse(await call("DELETE", "/api/kid/jobs", { kidToken, body: { id: willJob.id } })).status), true);
    // Rotate link -> old token stops working immediately!
    const rot = parse(await call("POST", "/api/account/kid-edit-link", { token: parentToken, body: { slug: "will-snow" } }));
    const newToken = new URL(rot.body.url).searchParams.get("kid");
    assert.notEqual(newToken, kidToken);
    assert.equal(parse(await call("GET", "/api/kid/session", { kidToken })).status, 401, "old token killed by rotation");
    assert.equal(parse(await call("GET", "/api/kid/session", { kidToken: newToken })).status, 200);

    // Revoke link -> new token stops working immediately!
    const rev = parse(await call("POST", "/api/account/kid-edit-revoke", { token: parentToken, body: { slug: "will-snow" } }));
    assert.equal(rev.status, 200);
    assert.equal(parse(await call("GET", "/api/kid/session", { kidToken: newToken })).status, 401, "token killed by revoke");
  } finally {
    if (oldMode === undefined) delete process.env.PUBLISH_TEST_MODE; else process.env.PUBLISH_TEST_MODE = oldMode;
    await rm(dir, { recursive: true, force: true });
  }
});
