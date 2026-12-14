import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileStore, setStore } from "../host/lib/store.mjs";
import { jobsForFeed } from "../host/lib/calendar.mjs";
import { handleRequest } from "../host/lib/router.mjs";

let dir;
test.beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "hb-cal-"));
  setStore(fileStore(dir));
  process.env.PUBLISH_TEST_MODE = "1";
  process.env.PAYWALL_MODE = "test";
  process.env.PUBLIC_ORIGIN = "http://sites.test";
});
test.afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

function call(method, pathname, { body, token } = {}) {
  return handleRequest({
    method,
    path: pathname,
    headers: { origin: "http://sites.test", authorization: token ? "Bearer " + token : "" },
    body: body ? JSON.stringify(body) : "",
    origin: "http://sites.test",
    query: new URL("http://sites.test" + pathname).searchParams
  });
}
async function json(res) { return { status: res.status, body: JSON.parse(res.body || "{}") }; }
function named(first, biz) {
  return `<!DOCTYPE html><html><head><title>${biz}</title></head><body><!-- hb-public --><script>window.__C={"first":"${first}","biz":"${biz}"};</script><h1>${biz}</h1></body></html>`;
}
async function parent(email) {
  const start = await json(await call("POST", "/api/auth/start", { body: { email } }));
  const session = await json(await call("POST", "/api/auth/verify", { body: { email, code: start.body.devCode } }));
  return session.body.token;
}

test("an untagged job stays on the original feed and an ambiguous name stays off every kid feed", () => {
  const jobs = [
    { id: "nath0001", slug: "nathanael-animal-care" },
    { id: "becc0001", slug: "becca-furry-friends" },
    { id: "legacy01" },
    { id: "ambig001", owner: "*" }
  ];
  const ownerOf = (job) => job.owner != null ? job.owner : (job.slug || "");
  const primary = jobsForFeed(jobs, "nathanael-animal-care", "nathanael-animal-care", ownerOf).map((job) => job.id);
  const becca = jobsForFeed(jobs, "becca-furry-friends", "nathanael-animal-care", ownerOf).map((job) => job.id);
  assert.deepEqual(primary, ["nath0001", "legacy01"]);
  assert.deepEqual(becca, ["becc0001"]);
  assert.equal(primary.includes("ambig001"), false);
  assert.equal(becca.includes("ambig001"), false);
});

test("the all-kids feed lists every kid and leaves the original URL unchanged", async () => {
  const token = await parent("cal-family@example.test");
  await call("POST", "/api/consent", { token, body: { consent: true } });
  await call("POST", "/api/publish", { token, body: { slug: "sam-one", html: named("Sam", "Sam One") } });
  const first = await json(await call("GET", "/api/me", { token }));
  assert.equal(first.body.calAllUrl, undefined);
  const original = first.body.calUrl;
  await call("POST", "/api/publish", { token, body: { slug: "sam-two", html: named("Sam", "Sam Two") } });
  const me = await json(await call("GET", "/api/me", { token }));
  assert.equal(me.body.calUrl, original);
  assert.ok(me.body.calAllUrl);
  assert.notEqual(me.body.calAllUrl, original);
  assert.equal(me.body.calAllName, "All kids' jobs");
  // A few days ahead of today, so the jobs are never old enough to be pruned.
  const soon = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(Date.now() + 5 * 864e5)) + "T16:00";
  for (const job of [
    { id: "samaaa1", service: "Mow one", customer: "Ada", address: "1 Oak", start: soon, slug: "sam-one", kid: "Sam" },
    { id: "sambbb1", service: "Mow two", customer: "Bea", address: "2 Oak", start: soon, slug: "sam-two", kid: "Sam" },
    { id: "samamb1", service: "Mystery", customer: "Cy", address: "3 Oak", start: soon, kid: "Sam" },
    { id: "legacy01", service: "Old job", customer: "Dee", address: "4 Oak", start: soon }
  ]) {
    const added = await json(await call("POST", "/api/jobs", { token, body: job }));
    assert.equal(added.body.ok, true, job.id);
  }
  const one = await call("GET", new URL(me.body.calendars.find((item) => item.slug === "sam-one").calUrl).pathname);
  const two = await call("GET", new URL(me.body.calendars.find((item) => item.slug === "sam-two").calUrl).pathname);
  const all = await call("GET", new URL(me.body.calAllUrl).pathname);
  assert.match(one.body, /UID:samaaa1@/);
  assert.match(one.body, /UID:legacy01@/);
  assert.equal(one.body.includes("UID:sambbb1@"), false);
  assert.equal(one.body.includes("UID:samamb1@"), false);
  assert.match(two.body, /UID:sambbb1@/);
  assert.equal(two.body.includes("UID:samaaa1@"), false);
  assert.equal(two.body.includes("UID:samamb1@"), false);
  assert.equal(two.body.includes("UID:legacy01@"), false);
  for (const id of ["samaaa1", "sambbb1", "samamb1", "legacy01"]) assert.match(all.body, new RegExp("UID:" + id + "@"));
  assert.match(all.body, /X-WR-CALNAME:All kids' jobs/);
  const again = await json(await call("GET", "/api/me", { token }));
  assert.equal(again.body.calUrl, original);
  assert.equal(again.body.calAllUrl, me.body.calAllUrl);
});
