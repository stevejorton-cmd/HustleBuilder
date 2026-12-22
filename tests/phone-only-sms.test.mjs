import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileStore, setStore } from "../host/lib/store.mjs";
import { handleRequest } from "../host/lib/router.mjs";

const futureDay = (days = 10) => new Date(Date.now() + days * 864e5).toISOString().slice(0, 10);

async function makeReq(method, pathname, { token, body } = {}) {
  const origin = "http://127.0.0.1:8787";
  const headers = { origin };
  if (token) headers.authorization = "Bearer " + token;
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

test("phone-only bookings expose customerPhone strictly to the signed-in parent (never kid jobs code, never email+phone)", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "hb-sms-"));
  const oldTestMode = process.env.PUBLISH_TEST_MODE;
  const oldPaywall = process.env.PAYWALL_MODE;
  process.env.PUBLISH_TEST_MODE = "1";
  process.env.PAYWALL_MODE = "test";
  setStore(fileStore(dir));
  try {
    const start = await makeReq("POST", "/api/auth/start", { body: { email: "sms-parent@example.com" } });
    const startData = JSON.parse(start.body);
    const ver = await makeReq("POST", "/api/auth/verify", { body: { email: "sms-parent@example.com", code: startData.devCode } });
    const token = JSON.parse(ver.body).token;
    await makeReq("POST", "/api/consent", { token, body: { consent: true } });
    await makeReq("POST", "/api/checkout", { token, body: { plan: "season" } });
    const html = '<!DOCTYPE html><html><head><title>Will</title></head><body><!-- hb-public --><h1>Will</h1><p>Student-owned. Parent-backed.</p><script>window.__C={"first":"Will","email":"sms-parent@example.com"};</script></body></html>';
    const pub = await makeReq("POST", "/api/publish", { token, body: { slug: "will-sms-test", html } });
    const pubData = JSON.parse(pub.body);
    assert.equal(pubData.ok, true, pub.body);

    const b1 = await makeReq("POST", "/api/book", {
      body: {
        slug: "will-sms-test", name: "Pat Neighbor", contact: "(402) 555-0144",
        service: "Shovel driveway", when: "Next week", address: "100 Main St",
        start: futureDay(10) + "T10:00", t: 4000
      }
    });
    assert.equal(JSON.parse(b1.body).ok, true);

    const b2 = await makeReq("POST", "/api/book", {
      body: {
        slug: "will-sms-test", name: "Sam Email", contact: "sam.neighbor@example.com, 402-555-0199",
        service: "Mow yard", when: "Next week", address: "102 Main St",
        start: futureDay(11) + "T10:00", t: 4000
      }
    });
    assert.equal(JSON.parse(b2.body).ok, true);

    const parentJobs = JSON.parse((await makeReq("GET", "/api/my-jobs", { token })).body);
    assert.equal(parentJobs.ok, true);
    const pat = parentJobs.jobs.find((j) => j.firstName === "Pat");
    const sam = parentJobs.jobs.find((j) => j.firstName === "Sam");
    assert.ok(pat, "phone-only booking present");
    assert.equal(pat.phoneOnly, true);
    assert.equal(pat.customerPhone, "4025550144");
    assert.ok(sam, "email+phone booking present");
    assert.equal(sam.phoneOnly, undefined);
    assert.equal(sam.customerPhone, undefined);

    const acct = JSON.parse((await makeReq("GET", "/api/account", { token })).body);
    const jobsCode = acct.jobCode || acct.jobsCode || pubData.jobCode || pubData.jobsCode || (acct.calendar && acct.calendar.jobsCode) || "";
    assert.ok(/^[a-z0-9]{8}$/.test(jobsCode), "expected family jobs code in " + JSON.stringify({ pubKeys: Object.keys(pubData), acctKeys: Object.keys(acct) }));
    const kidRes = JSON.parse((await makeReq("GET", "/api/my-jobs?code=" + encodeURIComponent(jobsCode))).body);
    const kidPat = kidRes.jobs.find((j) => j.firstName === "Pat");
    assert.ok(kidPat, "kid view sees booking");
    assert.equal(kidPat.customerPhone, undefined, "kid jobs code must never receive customerPhone");
    assert.equal(kidPat.phoneOnly, undefined, "kid jobs code must never receive phoneOnly");
  } finally {
    process.env.PUBLISH_TEST_MODE = oldTestMode;
    process.env.PAYWALL_MODE = oldPaywall;
    setStore(null);
    await rm(dir, { recursive: true, force: true });
  }
});

test("builder shell accent stays Mower red and standalone parents.html stays lightweight", async () => {
  const index = await readFile(new URL("../index.html", import.meta.url), "utf8");
  assert.match(index, /root\.style\.setProperty\("--accent","#CF4335"\)/);
  assert.match(index, /QR business card/);
  assert.match(index, /Door hanger/);
  assert.match(index, /Text confirmed/);
  assert.match(index, /Text on my way/);

  const parents = await readFile(new URL("../parents.html", import.meta.url));
  assert.ok(parents.length < 30000, "parents.html bytes " + parents.length);
  const text = parents.toString("utf8");
  assert.match(text, /id="forParents"/);
  assert.match(text, /src="\/config\/season\.js"/);
  assert.match(text, /href="\/\?build=1"/);
  assert.match(text, /href="\/\?account=1"/);
  assert.match(text, /href="\/taylor-demo"/);
});
