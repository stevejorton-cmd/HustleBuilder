// Browser check: a parent with six kids, each with their own page, reaches
// every kid's website, flyers, and jobs from a phone that never built any of
// them — and each kid's things stay that kid's.
import { spawn } from "child_process";
import { mkdtemp, rm } from "fs/promises";
import { tmpdir } from "os";
import path from "path";
import assert from "node:assert/strict";
import puppeteer from "puppeteer-core";

const chrome = process.env.CHROME || "/usr/local/bin/google-chrome";
const port = 18982;
const dir = await mkdtemp(path.join(tmpdir(), "hb-many-"));
const child = spawn(process.execPath, ["host/dev-server.mjs"], {
  cwd: path.resolve(path.dirname(new URL(import.meta.url).pathname), ".."),
  env: { ...process.env, PORT: String(port), HB_STORE_DIR: dir, PUBLISH_TEST_MODE: "1", PAYWALL_MODE: "test", ADMIN_SECRET: "dev-admin-secret" },
  stdio: ["ignore", "pipe", "pipe"]
});
child.stderr.on("data", (d) => process.stderr.write(d));
await new Promise((resolve, reject) => {
  const t = setTimeout(() => reject(new Error("server timeout")), 10000);
  child.stdout.on("data", (d) => { if (String(d).includes("listening")) { clearTimeout(t); resolve(); } });
});
const base = "http://127.0.0.1:" + port;
const email = "big-family@example.com";
const KIDS = [
  ["Ava", "Ava's Dog Walks", "pet", "ava-dog-walks"],
  ["Ben", "Ben's Snow Crew", "snow", "ben-snow-crew"],
  ["Cora", "Cora Car Wash", "wash", "cora-car-wash"],
  ["Dev", "Dev's Lawn Care", "lawn", "dev-lawn-care"],
  ["Ella", "Ella Reads", "tutor", "ella-reads"],
  ["Finn", "Finn's Odd Jobs", "odd", "finn-odd-jobs"]
];
const day = (d) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(Date.now() + d * 864e5)) + "T16:00";
const BOOKINGS = [["ben-snow-crew", "Pat Neighbor", day(3)], ["ben-snow-crew", "Lee Neighbor", day(4)], ["ella-reads", "Kim Neighbor", day(5)]];
const results = [];
const check = (name, pass, detail) => results.push({ name, pass: !!pass, ...(detail ? { detail } : {}) });
const errors = [];
const settle = (ms = 700) => new Promise((r) => setTimeout(r, ms));
let browser;
try {
  browser = await puppeteer.launch({ executablePath: chrome, headless: "new", args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  // The family tablet: the parent signs in once there, and each kid's build is
  // saved and published from it, the way the builder does.
  const tablet = await (await browser.createBrowserContext()).newPage();
  await tablet.goto(base + "/?build=1", { waitUntil: "domcontentloaded" });
  const made = await tablet.evaluate(async ({ email, KIDS, BOOKINGS }) => {
    const post = async (p, body) => (await fetch(p, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })).json();
    const s = await post("/api/auth/start", { email });
    await post("/api/auth/verify", { email, code: s.devCode });
    await post("/api/consent", { consent: true });
    const out = [];
    for (const [first, biz, type, slug] of KIDS) {
      const d = await post("/api/draft", { draft: { first, bizName: biz, type, town: "Lincoln" } });
      const html = `<!DOCTYPE html><html><head><title>${biz}</title></head><body><!-- hb-public --><h1>${biz}</h1><script>window.__C=${JSON.stringify({ first, biz, inbox: null })};</script></body></html>`;
      const p = await post("/api/publish", { slug, html, draftCode: d.code });
      out.push({ code: d.code, ok: p.ok, slug: p.slug, error: p.error || "" });
    }
    for (const [slug, name, start] of BOOKINGS) {
      const b = await post("/api/book", { slug, name, contact: name.split(" ")[0].toLowerCase() + "@example.com", service: "A job", when: "Soon", address: "1 Elm", start, t: 5000 });
      out.push({ booked: slug, ok: b.ok, error: b.error || "" });
    }
    return out;
  }, { email, KIDS, BOOKINGS });
  check("six kids' pages are published and three jobs booked from the tablet", made.length === 9 && made.every((m) => m.ok), JSON.stringify(made));

  // The parent's own phone: it has never seen any of these builds.
  const phone = await (await browser.createBrowserContext()).newPage();
  phone.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));
  await phone.setViewport({ width: 390, height: 844 });
  await phone.goto(base + "/?account=1", { waitUntil: "networkidle2" });
  await phone.waitForSelector("#acctEmail", { visible: true });
  await phone.type("#acctEmail", email);
  await phone.click("#acctSend");
  await phone.waitForFunction(() => /code is \d{6}/.test(document.getElementById("acctCodeMsg").textContent));
  await phone.type("#acctCode", await phone.$eval("#acctCodeMsg", (e) => e.textContent.match(/\d{6}/)[0]));
  await phone.click("#acctVerify");
  await phone.waitForFunction(() => document.querySelectorAll("#accountSites .acct").length >= 6, { timeout: 20000 });
  const cards = await phone.evaluate(() => [...document.querySelectorAll("#accountSites .acct")].map((c) => ({ title: c.querySelector("h3").textContent, buttons: [...c.querySelectorAll(".kid-actions button")].map((b) => b.textContent) })));
  check("the phone lists all six kids by name", cards.length === 6 && KIDS.every(([first, biz]) => cards.some((c) => c.title === first + " · " + biz)), JSON.stringify(cards.map((c) => c.title)));
  check("every kid's card has Edit website, Flyers, and Jobs", cards.every((c) => c.buttons.join("|") === "Edit website|Flyers|Jobs"), JSON.stringify(cards.map((c) => c.buttons)));
  const buildsRows = await phone.$$eval("#buildsBox p", (ps) => ps.map((p) => p.textContent));
  check("all six builds are listed on a device that built none of them", KIDS.every(([, biz]) => buildsRows.some((t) => t.includes(biz))), JSON.stringify(buildsRows));
  const pills = await phone.$$eval("#kidBar button", (bs) => bs.map((b) => b.textContent));
  check("the kid switcher shows every kid", pills.length === 6, JSON.stringify(pills));
  if (process.env.SHOTS) await phone.screenshot({ path: path.join(process.env.SHOTS, "six-kids-account.png") });

  const cardAction = async (first, label) => {
    await phone.evaluate(({ first, label }) => {
      const card = [...document.querySelectorAll("#accountSites .acct")].find((c) => c.querySelector("h3").textContent.startsWith(first + " · "));
      [...card.querySelectorAll(".kid-actions button")].find((b) => b.textContent === label).click();
    }, { first, label });
  };
  // Dev's flyers.
  await cardAction("Dev", "Flyers");
  await phone.waitForFunction(() => document.body.classList.contains("flyers-on") && document.querySelector('input[data-k="first"]').value === "Dev", { timeout: 20000 });
  const flyerState = await phone.evaluate(() => ({ first: document.querySelector('input[data-k="first"]').value, biz: document.querySelector('input[data-k="bizName"]')?.value || "", draft: localStorage.getItem("hb-draft") }));
  check("Flyers opens Dev's build in the flyer studio", flyerState.first === "Dev" && flyerState.biz === "Dev's Lawn Care" && flyerState.draft === made[3].code, JSON.stringify(flyerState));
  if (process.env.SHOTS) await phone.screenshot({ path: path.join(process.env.SHOTS, "six-kids-dev-flyers.png") });

  // Ben's jobs, from the account.
  await phone.evaluate(() => document.getElementById("mBuild").click());
  await phone.goto(base + "/?account=1", { waitUntil: "networkidle2" });
  await phone.waitForFunction(() => document.querySelectorAll("#accountSites .acct").length >= 6, { timeout: 20000 });
  await cardAction("Ben", "Jobs");
  await phone.waitForFunction(() => document.body.classList.contains("boss-on") && document.querySelectorAll("#jobList .kidjob, #jobList > *").length > 0, { timeout: 20000 });
  await settle(1200);
  const jobs = await phone.evaluate(() => ({ filter: document.getElementById("jobKidFilter").value, rows: [...document.querySelectorAll("#jobList > *")].map((r) => r.textContent.replace(/\s+/g, " ").slice(0, 120)) }));
  check("Jobs opens My jobs showing only Ben's bookings", jobs.filter === "ben-snow-crew" && jobs.rows.length === 2 && jobs.rows.every((t) => /Pat|Lee/.test(t) && !/Kim/.test(t)), JSON.stringify(jobs));
  const all = await phone.evaluate(() => { const s = document.getElementById("jobKidFilter"); s.value = ""; s.dispatchEvent(new Event("change")); return [...document.querySelectorAll("#jobList > *")].length; });
  check("'All kids' shows every kid's bookings together", all === 3, String(all));

  // Ella's website.
  await phone.evaluate(() => document.getElementById("mBuild").click());
  await phone.goto(base + "/?account=1", { waitUntil: "networkidle2" });
  await phone.waitForFunction(() => document.querySelectorAll("#accountSites .acct").length >= 6, { timeout: 20000 });
  await cardAction("Ella", "Edit website");
  await phone.waitForFunction(() => document.querySelector('input[data-k="first"]').value === "Ella" && !document.body.classList.contains("flyers-on"), { timeout: 20000 });
  check("Edit website opens Ella's build in the builder", (await phone.$eval('input[data-k="bizName"]', (e) => e.value).catch(() => "")) === "Ella Reads");
  // Switch kids with the bar, then back: each kid's build is intact.
  await phone.evaluate(() => [...document.querySelectorAll("#kidBar button")].find((b) => /Ava/.test(b.textContent)).click());
  await phone.waitForFunction(() => document.querySelector('input[data-k="first"]').value === "Ava", { timeout: 20000 });
  await phone.evaluate(() => [...document.querySelectorAll("#kidBar button")].find((b) => /Ella/.test(b.textContent)).click());
  await phone.waitForFunction(() => document.querySelector('input[data-k="first"]').value === "Ella", { timeout: 20000 });
  const pillsAfter = await phone.$$eval("#kidBar button", (bs) => bs.map((b) => b.textContent));
  check("opening kids from the phone adds no blank 'Untitled page' kid", pillsAfter.length === 6 && !pillsAfter.some((t) => /Untitled/.test(t)), JSON.stringify(pillsAfter));
  check("the kid switcher moves between kids without mixing them", (await phone.$eval('input[data-k="bizName"]', (e) => e.value).catch(() => "")) === "Ella Reads");
  // Two devices on one kid: a second phone changes Ella's business name;
  // the first phone's next save must not erase it without asking.
  const phone2 = await (await browser.createBrowserContext()).newPage();
  phone2.on("pageerror", (e) => errors.push("phone2: " + String(e).slice(0, 200)));
  await phone2.setViewport({ width: 390, height: 844 });
  await phone2.goto(base + "/?account=1", { waitUntil: "networkidle2" });
  await phone2.waitForSelector("#acctEmail", { visible: true });
  await phone2.type("#acctEmail", email);
  await phone2.click("#acctSend");
  await phone2.waitForFunction(() => /code is \d{6}/.test(document.getElementById("acctCodeMsg").textContent));
  await phone2.type("#acctCode", await phone2.$eval("#acctCodeMsg", (e) => e.textContent.match(/\d{6}/)[0]));
  await phone2.click("#acctVerify");
  await phone2.waitForFunction(() => document.querySelectorAll("#accountSites .acct").length >= 6, { timeout: 20000 });
  await phone2.evaluate(() => { const card = [...document.querySelectorAll("#accountSites .acct")].find((c) => c.querySelector("h3").textContent.startsWith("Ella · ")); [...card.querySelectorAll(".kid-actions button")].find((b) => b.textContent === "Edit website").click(); });
  await phone2.waitForFunction(() => document.querySelector('input[data-k="first"]').value === "Ella", { timeout: 20000 });
  await phone2.evaluate(() => { const el = document.getElementById("bizName"); el.value = "Ella Reads Aloud"; el.dispatchEvent(new Event("input", { bubbles: true })); });
  await phone2.waitForFunction(async () => { const code = localStorage.getItem("hb-draft"); const r = await fetch("/api/draft/" + code); const d = await r.json(); return d.ok && d.draft.bizName === "Ella Reads Aloud"; }, { timeout: 20000, polling: 500 });
  await phone.evaluate(() => { const el = document.getElementById("bizName"); el.value = "Ella Reads Books"; el.dispatchEvent(new Event("input", { bubbles: true })); });
  await phone.waitForFunction(() => /changed on another device/.test(document.getElementById("modal")?.textContent || ""), { timeout: 20000 });
  check("a save from an out-of-date device asks instead of overwriting", true);
  const serverName = await phone.evaluate(async () => (await (await fetch("/api/draft/" + localStorage.getItem("hb-draft"))).json()).draft.bizName);
  check("the other device's change is still saved while it asks", serverName === "Ella Reads Aloud", serverName);
  if (process.env.SHOTS) await phone.screenshot({ path: path.join(process.env.SHOTS, "edit-conflict.png") });
  await phone.click("#dcNewer");
  await phone.waitForFunction(() => document.getElementById("bizName").value === "Ella Reads Aloud", { timeout: 10000 });
  check("'Open the newer version' loads the other device's change", true);
  const overflow = await phone.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check("no sideways scroll at 390px", overflow <= 2, String(overflow));
  check("no page errors", errors.length === 0, errors.join(" | "));
} catch (error) {
  check("six-kid flow ran to the end", false, String(error && error.stack || error).slice(0, 700));
} finally {
  if (browser) await browser.close();
  child.kill();
  await rm(dir, { recursive: true, force: true });
}
console.log(JSON.stringify(results, null, 2));
assert.ok(results.length > 5);
if (results.some((r) => !r.pass)) process.exit(1);
