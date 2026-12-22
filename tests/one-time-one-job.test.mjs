// One kid, one hour, one job: a neighbor cannot take a time that is already
// confirmed, and a parent is told before they promise the same hour twice.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileStore, setStore } from "../host/lib/store.mjs";
import { handleRequest } from "../host/lib/router.mjs";

const pad = (n) => String(n).padStart(2, "0");
const day = (n) => { const d = new Date(Date.now() + n * 864e5); return d.getUTCFullYear() + "-" + pad(d.getUTCMonth() + 1) + "-" + pad(d.getUTCDate()); };
const DAY = day(10);
let dir;
test.beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "hb-onetime-"));
  setStore(fileStore(dir));
  Object.assign(process.env, { PUBLISH_TEST_MODE: "1", PAYWALL_MODE: "test", PUBLIC_ORIGIN: "http://sites.test" });
});
test.afterEach(async () => { await rm(dir, { recursive: true, force: true }); });

const raw = (method, url, { body, token, headers } = {}) => handleRequest({
  method, path: url, origin: "http://sites.test", query: new URL("http://sites.test" + url).searchParams,
  headers: { origin: "http://sites.test", authorization: token ? "Bearer " + token : "", ...(headers || {}) },
  body: typeof body === "string" ? body : body ? JSON.stringify(body) : ""
});
const call = async (...args) => { const r = await raw(...args); return { status: r.status, body: JSON.parse(r.body || "{}") }; };
const html = (first) => `<!DOCTYPE html><html><head><title>${first}</title></head><body><!-- hb-public --><h1>${first}</h1><p>Kid-owned. Parent-backed.</p><script>window.SITE_FIRST="${first}";</script></body></html>`;
async function family() {
  const email = "onetime@example.com", s = await call("POST", "/api/auth/start", { body: { email } });
  const token = (await call("POST", "/api/auth/verify", { body: { email, code: s.body.devCode } })).body.token;
  await call("POST", "/api/consent", { token, body: { consent: true } });
  for (const [slug, first] of [["maya-snow", "Maya"], ["owen-snow", "Owen"]]) assert.equal((await call("POST", "/api/publish", { token, body: { slug, html: html(first), draftCode: slug === "maya-snow" ? "abcd2345" : "abcd2346", meta: { first, biz: first + " Snow" } } })).status, 200);
  return { email, token };
}
const t12 = (t) => { const [h, m] = t.split(":").map(Number); return (h % 12 || 12) + ":" + pad(m) + " " + (h >= 12 ? "PM" : "AM"); };
const book = (name, time, over = {}) => call("POST", "/api/book", { body: { slug: "maya-snow", name, contact: name.toLowerCase() + "@example.com", service: "Shovel the driveway", price: "10", when: "Saturday at " + t12(time), start: DAY + "T" + time, address: "1 Example Lane", t: 5000, ...over } });
const jobs = async (token) => (await call("GET", "/api/my-jobs", { token })).body.jobs;
const find = async (token, name) => (await jobs(token)).find((j) => j.firstName === name);
const act = (job, body) => call("POST", "/api/job/" + job.action, { body: { json: true, ...body } });

test("a neighbor cannot take a time that is already confirmed", async () => {
  const { token, email } = await family();
  const id = "a".repeat(20);
  assert.equal((await book("Sam", "16:00", { requestId: id })).status, 200);
  assert.equal((await book("Pat", "16:00")).status, 200, "a request alone does not hold the time");
  assert.equal((await act(await find(token, "Sam"), { status: "confirmed" })).body.status, "confirmed");
  const mail = async () => (await call("GET", "/api/test/outbox?email=" + encodeURIComponent(email))).body.messages.length;
  const before = await mail();
  for (const time of ["16:00", "15:30", "16:30"]) {
    const no = await book("Lee", time);
    assert.equal(no.status, 409, time); assert.equal(no.body.error, "taken");
    assert.match(no.body.message, /just booked that time\. Pick a different time or day/);
    assert.deepEqual(no.body.busy, [[DAY + "T16:00", DAY + "T17:00"]]);
    assert.doesNotMatch(JSON.stringify(no.body), /Sam|sam@|Example Lane|Shovel/);
  }
  assert.equal(await find(token, "Lee"), undefined); assert.equal(await mail(), before, "the parent hears nothing about a refused time");
  assert.equal((await book("Lee", "17:00")).status, 200, "the next hour is free");
  assert.equal((await book("Kim", "15:00")).status, 200, "the hour before is free");
  assert.equal((await book("Ari", "16:00", { slug: "owen-snow" })).status, 200, "a brother or sister can work at the same time");
  assert.equal((await book("Bo", "16:00", { when: "Saturday" })).status, 200, "a day without a clock time is still a question for the parent");
  const again = await book("Sam", "16:00", { requestId: id });
  assert.equal(again.body.duplicate, true, "a retry of the booked request is not told its own time is taken");
});

test("cancelling a confirmed job opens its time again", async () => {
  const { token } = await family();
  await book("Sam", "16:00"); await act(await find(token, "Sam"), { status: "confirmed" });
  assert.equal((await book("Lee", "16:00")).status, 409);
  await act(await find(token, "Sam"), { status: "cancelled" });
  assert.equal((await book("Lee", "16:00")).status, 200);
});

test("the parent is told before confirming two jobs in one hour, and can still choose both", async () => {
  const { token } = await family();
  await book("Sam", "16:00"); await book("Pat", "16:30"); await book("Kim", "18:00");
  assert.match((await find(token, "Sam")).clash, /^Another neighbor wants this time too: Shovel the driveway for Pat, Saturday at 4:30 PM\.$/);
  assert.equal((await find(token, "Kim")).clash, undefined);
  await act(await find(token, "Sam"), { status: "confirmed" });
  const pat = await find(token, "Pat");
  assert.match(pat.clash, /^(Maya|Your kid) already has a job at that time: Shovel the driveway for Sam, Saturday at 4:00 PM\.$/);
  assert.equal((await find(token, "Sam")).clash, undefined, "an answered job is not nagged about");
  const no = await act(pat, { status: "confirmed" });
  assert.equal(no.status, 409); assert.equal(no.body.error, "clash"); assert.equal(no.body.message, pat.clash);
  assert.equal((await find(token, "Pat")).status, "new");
  const link = "/api/job/" + pat.action, form = { "content-type": "application/x-www-form-urlencoded" };
  assert.match((await raw("GET", link)).body, /Same time as another job/);
  const page = await raw("POST", link, { headers: form, body: "status=confirmed" });
  assert.equal(page.status, 409); assert.match(page.body, /Two jobs at the same time\?/); assert.match(page.body, /name="both" value="1"/);
  assert.equal((await find(token, "Pat")).status, "new");
  assert.equal((await raw("POST", link, { headers: form, body: "both=1&status=confirmed" })).status, 200);
  assert.equal((await find(token, "Pat")).status, "confirmed");
  assert.equal((await act(await find(token, "Kim"), { status: "confirmed" })).body.status, "confirmed", "a free hour needs no second tap");
});

test("two parents confirming at the same moment cannot both get the hour", async () => {
  const { token } = await family();
  await book("Sam", "16:00"); await book("Pat", "16:00");
  const sam = await find(token, "Sam"), pat = await find(token, "Pat");
  const out = await Promise.all([act(sam, { status: "confirmed" }), act(pat, { status: "confirmed" })]);
  assert.deepEqual(out.map((r) => r.status).sort(), [200, 409]);
  assert.equal((await jobs(token)).filter((j) => j.status === "confirmed").length, 1);
});

test("a kid sees no clash note, since only a parent can answer it", async () => {
  const { token } = await family();
  await book("Sam", "16:00"); await book("Pat", "16:00");
  const code = "abcd2345";
  const kid = (await call("GET", "/api/my-jobs?code=" + code)).body;
  assert.equal(kid.parentAuthenticated, false); assert.equal(kid.jobs.length, 2); assert.doesNotMatch(JSON.stringify(kid), /clash/);
});

test("moving a booking respects the same rule on both sides", async () => {
  const { token } = await family();
  await book("Sam", "16:00"); await act(await find(token, "Sam"), { status: "confirmed" });
  const manage = (await book("Pat", "18:00")).body.manageUrl, url = new URL(manage).pathname;
  const taken = await raw("POST", url, { body: { action: "reschedule", start: DAY + "T16:00" } });
  assert.equal(taken.status, 409); assert.match(taken.body, /That time is already booked\. Please choose another time\./);
  assert.equal((await raw("POST", url, { body: { action: "reschedule", start: DAY + "T19:00" } })).status, 200);
  // Someone else is confirmed for 7 PM before the parent answers the move.
  await book("Kim", "19:00"); await act(await find(token, "Kim"), { status: "confirmed", both: true });
  const pat = await find(token, "Pat"), move = { status: "accept-reschedule", start: DAY + "T19:00" };
  assert.match(pat.clash, /for Kim/);
  assert.equal((await act(pat, move)).body.error, "clash");
  assert.equal((await act(pat, { ...move, both: true })).body.status, "confirmed");
  const own = await book("Lee", "21:00"), ownUrl = new URL(own.body.manageUrl).pathname;
  await act(await find(token, "Lee"), { status: "confirmed" });
  assert.equal((await raw("POST", ownUrl, { body: { action: "reschedule", start: DAY + "T21:30" } })).status, 200, "a booking never clashes with itself");
});

test("repeating visits are checked one by one before they are approved", async () => {
  const { token } = await family();
  const later = day(17) + "T16:00";
  await book("Sam", "16:00", { start: later }); await act(await find(token, "Sam"), { status: "confirmed" });
  await book("Pat", "16:00", { freq: "Every week" });
  const pat = await find(token, "Pat");
  assert.ok(pat.recurrence, "the sample is a repeating request");
  const go = { status: "approve-series", start: DAY + "T16:00", count: 3 };
  const no = await act(pat, go);
  assert.equal(no.body.error, "clash"); assert.match(no.body.message, /already has a job during these visits: .*for Sam/);
  assert.equal((await jobs(token)).length, 2, "nothing was created");
  assert.equal((await act(pat, { ...go, both: true })).status, 200);
  assert.equal((await jobs(token)).filter((j) => j.status === "confirmed").length, 4);
});
