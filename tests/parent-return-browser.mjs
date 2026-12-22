// Browser check: a parent who set up a kid's page can get back in easily.
// Kid's tablet signs in and publishes; later the parent's own phone signs
// in by the emailed one-tap link; both stay signed in; the header link and
// the intro lead to the account; sign-out ends only that device.
import { spawn } from "child_process";
import { mkdtemp, rm } from "fs/promises";
import { tmpdir } from "os";
import path from "path";
import assert from "node:assert/strict";
import puppeteer from "puppeteer-core";

const chrome = process.env.CHROME || "/usr/local/bin/google-chrome";
const port = 18981;
const dir = await mkdtemp(path.join(tmpdir(), "hb-return-"));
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
const email = "returning-parent@example.com";
const results = [];
const check = (name, pass, detail) => results.push({ name, pass: !!pass, ...(detail ? { detail } : {}) });
const errors = [];
const state = (page) => page.evaluate(() => {
  const top = (id) => { const e = document.getElementById(id); return e && e.getClientRects().length ? Math.round(e.getBoundingClientRect().top) : null; };
  return { url: location.pathname + location.search, account: top("accountScreen"), signIn: top("acctSignIn"), pubBox: top("pubBox"), sites: (document.getElementById("accountSites") || {}).innerText || "", msg: (document.getElementById("accountMsg") || {}).textContent, header: (document.getElementById("parentsLink") || {}).textContent, intro: !!document.querySelector("#intro:not([hidden])") };
});
const settle = () => new Promise((r) => setTimeout(r, 900));
let browser;
try {
  browser = await puppeteer.launch({ executablePath: chrome, headless: "new", args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  const tablet = await (await browser.createBrowserContext()).newPage();
  tablet.on("pageerror", (e) => errors.push("tablet: " + String(e).slice(0, 200)));
  await tablet.setViewport({ width: 390, height: 844 });
  await tablet.goto(base + "/?account=1", { waitUntil: "networkidle2" });
  await tablet.waitForSelector("#acctEmail", { visible: true });
  let s = await state(tablet);
  check("signed out, /?account=1 shows one sign-in form at the top", s.signIn !== null && s.signIn < 400 && s.pubBox === null && !/Loading/.test(s.msg), JSON.stringify(s));
  await tablet.type("#acctEmail", email);
  await tablet.click("#acctSend");
  await tablet.waitForFunction(() => /code is \d{6}/.test(document.getElementById("acctCodeMsg").textContent));
  check("sending a code needs no checkbox", true);
  const code = await tablet.$eval("#acctCodeMsg", (e) => e.textContent.match(/\d{6}/)[0]);
  await tablet.type("#acctCode", code);
  await tablet.click("#acctVerify");
  await tablet.waitForFunction(() => /Signed in/.test(document.getElementById("accountMsg").textContent) && document.getElementById("acctSignIn").hidden, { timeout: 15000 });
  s = await state(tablet);
  check("the code signs in and shows the account", s.signIn === null && s.header === "Your account", JSON.stringify(s));
  const published = await tablet.evaluate(async () => {
    await fetch("/api/consent", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ consent: true }) });
    const r = await fetch("/api/publish", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ slug: "ava-dog-walks", html: "<!DOCTYPE html><html><head><title>Ava</title></head><body><!-- hb-public --><h1>Ava</h1></body></html>" }) });
    return (await r.json()).ok;
  });
  check("the tablet publishes a page", published);

  // Days later, the parent's own phone. A new browser: no cookie, no hints.
  const phone = await (await browser.createBrowserContext()).newPage();
  phone.on("pageerror", (e) => errors.push("phone: " + String(e).slice(0, 200)));
  await phone.setViewport({ width: 390, height: 844 });
  await phone.goto(base + "/", { waitUntil: "networkidle2" });
  await settle();
  s = await state(phone);
  const introLink = await phone.$('.intro-parent a[href="/?account=1"]');
  check("a new visitor's kid intro offers a parent sign-in", s.intro && !!introLink);
  await Promise.all([phone.waitForNavigation({ waitUntil: "networkidle2" }), phone.evaluate(() => document.querySelector('.intro-parent a[href="/?account=1"]').click())]);
  await phone.waitForSelector("#acctEmail", { visible: true });
  check("it leads straight to the account sign-in", (await state(phone)).signIn !== null);
  // The parent asks for a code here, then taps the button in the email instead.
  await phone.type("#acctEmail", email);
  await phone.click("#acctSend");
  await phone.waitForFunction(() => /code is \d{6}/.test(document.getElementById("acctCodeMsg").textContent));
  const outbox = await phone.evaluate(async (email) => (await (await fetch("/api/test/outbox?email=" + encodeURIComponent(email))).json()).messages, email);
  const codeMail = outbox.filter((m) => m.subject === "Open your kids’ pages — Hustle Builder sign-in").pop();
  const link = (codeMail.text.match(/https?:\/\/\S+\/api\/auth\/link\/[a-f0-9]{48}/) || [])[0];
  check("the code email has a one-tap sign-in link", !!link && /Open my kids’ pages/.test(codeMail.html));
  await phone.goto(link, { waitUntil: "networkidle2" });
  check("opening the link only shows a button", /Sign in to Hustle Builder/.test(await phone.evaluate(() => document.body.innerText)) && (await phone.evaluate(async () => (await fetch("/api/me")).status)) === 401);
  await Promise.all([phone.waitForNavigation({ waitUntil: "networkidle2" }), phone.click("form button")]);
  await phone.waitForFunction(() => /Signed in/.test((document.getElementById("accountMsg") || {}).textContent || ""), { timeout: 15000 });
  s = await state(phone);
  check("the button signs the phone in and lands on the family's pages", s.url === "/?account=1" && /AVA-DOG-WALKS/i.test(s.sites) && s.account !== null && s.account < 200, JSON.stringify(s));
  check("the tablet is still signed in", (await tablet.evaluate(async () => (await fetch("/api/me")).status)) === 200);

  // Coming back to the home page as a signed-in parent.
  await phone.goto(base + "/", { waitUntil: "networkidle2" });
  await settle();
  s = await state(phone);
  check("a signed-in parent gets no kid intro and a 'Your account' link", !s.intro && s.header === "Your account", JSON.stringify(s));
  await phone.evaluate(() => document.getElementById("parentsLink").click());
  await phone.waitForFunction(() => /AVA-DOG-WALKS/i.test((document.getElementById("accountSites") || {}).innerText || ""), { timeout: 15000 });
  check("one tap on the header reaches the account", true);
  const overflow = await phone.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check("no sideways scroll at 390px", overflow <= 2, String(overflow));
  if (process.env.SHOTS) await phone.screenshot({ path: path.join(process.env.SHOTS, "parent-account.png") });

  // Sign out on the phone: the tablet stays in.
  await phone.$eval("#acctSignOut", (b) => b.scrollIntoView({ block: "center" }));
  await phone.click("#acctSignOut");
  await phone.waitForFunction(() => /Signed out/.test(document.getElementById("accountMsg").textContent), { timeout: 15000 });
  check("signing out the phone leaves the tablet signed in", (await tablet.evaluate(async () => (await fetch("/api/me")).status)) === 200 && (await phone.evaluate(async () => (await fetch("/api/me")).status)) === 401);
  await phone.goto(base + "/account", { waitUntil: "networkidle2" });
  check("hustlebuilder.org/account opens the account screen", new URL(phone.url()).search === "?account=1");
  check("no page errors", errors.length === 0, errors.join(" | "));
} catch (error) {
  check("returning-parent flow ran to the end", false, String(error && error.stack || error).slice(0, 600));
} finally {
  if (browser) await browser.close();
  child.kill();
  await rm(dir, { recursive: true, force: true });
}
console.log(JSON.stringify(results, null, 2));
assert.ok(results.length > 5);
if (results.some((r) => !r.pass)) process.exit(1);
