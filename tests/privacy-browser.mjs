// Types an unusual value into every field and uploads a photo, then fails if any
// of it leaves the browser before a parent consents.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import puppeteer from "puppeteer-core";

const port = Number(process.env.PORT || 8797), base = "http://127.0.0.1:" + port;
const chrome = process.env.CHROME || "/usr/bin/google-chrome";
const dir = mkdtempSync(path.join(os.tmpdir(), "hb-privacy-"));
const server = spawn(process.execPath, ["host/dev-server.mjs"], { env: { ...process.env, PORT: String(port), HB_STORE_DIR: dir, PUBLISH_TEST_MODE: "1", PAYWALL_MODE: "test" }, stdio: ["ignore", "pipe", "inherit"] });
await new Promise((r) => server.stdout.on("data", (d) => String(d).includes("listening") && r()));
const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = false;
try {
  const page = await (await browser.createBrowserContext()).newPage();
  await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  const sent = [], errors = [];
  let limited = false;
  await page.setRequestInterception(true);
  page.on("request", (r) => {
    if (r.url().startsWith("http")) { let u = r.url(); try { u = decodeURIComponent(u); } catch {} sent.push({ what: r.method() + " " + u.replace(base, ""), text: (u + "\n" + (r.postData() || "") + "\n" + JSON.stringify(r.headers())).toLowerCase() }); }
    if (limited && r.url().endsWith("/api/preview")) r.respond({ status: 429, contentType: "application/json", body: '{"ok":false,"error":"limit"}' });
    else r.continue();
  });
  page.on("pageerror", (e) => errors.push(e.message));
  const preview = (text) => page.waitForFunction((t) => document.querySelector("#frame").srcdoc.includes(t), { timeout: 8000 }, text);

  await page.goto(base + "/", { waitUntil: "networkidle0" });
  await page.click("#introStart");
  // Every text field the builder has, whatever step it is on.
  const secrets = await page.evaluate(() => {
    const out = [];
    document.querySelectorAll("#shell input, #shell textarea").forEach((el, i) => {
      if (/^(checkbox|radio|file|range|color|hidden|time|date)$/.test(el.type) || el.readOnly || /^(pubEmail|pubCode|pubSlug)$/.test(el.id)) return;
      const k = el.dataset.k || el.id || "field" + i;
      const v = el.type === "number" || k === "seasonPrice" ? String(7300 + i) : /phone/i.test(k) ? "402555" + (7300 + i) : k === "siteUrl" ? "https://zq" + i + "wx.example/home" : "Zq" + i + "wx";
      el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true }));
      out.push([k, v.toLowerCase()]);
    });
    return out;
  });
  await wait(900);
  // Jobs, prices, week, reviews and photos live in lists. Put them in the saved
  // draft and come back, as a kid would the next day.
  secrets.push(...await page.evaluate(() => {
    const key = "hustle-builder-v3", S = JSON.parse(localStorage.getItem(key));
    S.svcEdited = true; S.services = [{ n: "Zqjobwx", p: "7391", d: "Zqdetailwx" }, { n: "Zqaskwx", p: "Zqpricewx" }];
    S.sched[2] = { on: true, from: "06:47", to: "20:13" };
    S.reviews = [{ n: "Zqneighborwx", q: "Zqpraisewx", stars: 5 }];
    const c = document.createElement("canvas"); c.width = c.height = 40; const g = c.getContext("2d"); for (let i = 0; i < 40; i++) { g.fillStyle = `hsl(${i * 9},90%,50%)`; g.fillRect(i, 0, 1, 40); }
    const photo = c.toDataURL("image/png");
    S.proof = [{ a: photo, b: photo, cap: "Zqcaptionwx" }];
    localStorage.setItem(key, JSON.stringify(S));
    return [["job", "zqjobwx"], ["job price", "7391"], ["job detail", "zqdetailwx"], ["job 2", "zqaskwx"], ["job 2 price", "zqpricewx"], ["start time", "06:47"], ["end time", "20:13"], ["review name", "zqneighborwx"], ["review", "zqpraisewx"], ["caption", "zqcaptionwx"], ["photo", photo.slice(60, 160).toLowerCase()]];
  }));
  await page.goto(base + "/?build=1", { waitUntil: "networkidle0" });
  assert.ok(secrets.length > 20, "found the fields: " + secrets.length);
  for (const t of ["Zqjobwx", "Zqdetailwx", "Zqcaptionwx", "Zqpraisewx", "$7391"]) await preview(t);
  // Walk every step, open the preview, then the flyers and jobs screens.
  const steps = await page.$$eval("#stepJump option", (o) => o.map((x) => x.value));
  for (const s of steps) { await page.select("#stepJump", s); await wait(500); }
  for (const id of ["#mFlyers", "#mBoss", "#mBuild"]) { await page.evaluate((q) => document.querySelector(q).click(), id); await wait(700); }
  const leaks = () => secrets.flatMap(([k, v]) => sent.filter((r) => r.text.includes(v)).map((r) => k + " was sent in " + r.what.slice(0, 80)));
  assert.deepEqual(leaks(), []);
  assert.ok(sent.some((r) => r.what.startsWith("POST /api/preview")), "the preview was really requested");

  // A parent signs in but has not agreed yet. Their email and code are the only additions.
  await page.select("#stepJump", steps.at(-1));
  await page.evaluate(() => { document.querySelectorAll("details").forEach((d) => { d.open = true; }); document.querySelector("#pubEmail").value = "parent@example.com"; const o = document.querySelector("#parentOwner"); if (o) o.checked = true; document.querySelector("#pubSend").click(); });
  await page.waitForFunction(() => /code is \d{6}/.test(document.querySelector("#pubCodeMsg").textContent));
  await page.evaluate(() => { document.querySelector("#pubCode").value = document.querySelector("#pubCodeMsg").textContent.match(/\d{6}/)[0]; document.querySelector("#pubVerify").click(); });
  await page.waitForSelector("#pubReady:not([hidden])");
  await wait(1200);
  assert.deepEqual(leaks(), [], "nothing personal leaves between sign-in and consent");
  assert.ok(!sent.some((r) => r.what.includes("/api/slug")), "the link name is not checked before consent");
  assert.match(await page.$eval("#slugStatus", (e) => e.textContent), /once a parent agrees/);
  await page.evaluate(() => document.querySelector("#pubConsent").click());
  await page.waitForFunction(() => /free|taken|use/i.test(document.querySelector("#slugStatus").textContent) && !/once a parent/.test(document.querySelector("#slugStatus").textContent));
  assert.ok(sent.some((r) => r.what.includes("/api/slug")), "agreeing checks the link");

  // A busy network: words still update, a new look says so, then catches up alone.
  limited = true;
  await page.evaluate(() => { const e = document.querySelector("#aboutCustom"); e.value = "Olive mows"; e.dispatchEvent(new Event("input", { bubbles: true })); });
  await preview("Olive mows");
  assert.equal(await page.$eval("#previewNote", (e) => e.hidden), true, "typing does not need the network");
  await page.evaluate(() => document.querySelector('[data-type="pet"]').click());
  await page.waitForFunction(() => !document.querySelector("#previewNote").hidden);
  assert.match(await page.$eval("#previewNote", (e) => e.textContent), /work is saved.*catching up/i);
  limited = false;
  await preview("petsafe");
  await page.waitForFunction(() => document.querySelector("#previewNote").hidden);
  assert.deepEqual(errors, []);
  console.log("PASS " + secrets.length + " typed, scheduled and uploaded values stayed on the device until consent; the preview recovers by itself");
} catch (e) { failed = true; console.error(e); }
finally { await browser.close(); server.kill(); }
process.exit(failed ? 1 : 0);
