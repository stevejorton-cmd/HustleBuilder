// Browser regression checks for the HustleBuilder overhaul:
// 1) Signed-out /?draft=<code> prompts cleanly, signs in, and opens the kid's build with live URL hydrated.
// 2) Wrong parent email opening /?draft=<code> shows a clear actionable error (never silent).
// 3) 3+ kid family on /account displays Pay/Renew buttons (C1 fix).
// 4) Clicking "Edit website" exits Account View cleanly and shows the active editing context bar.
import { spawn } from "child_process";
import { mkdtemp, rm } from "fs/promises";
import { tmpdir } from "os";
import path from "path";
import assert from "node:assert/strict";
import puppeteer from "puppeteer-core";

const chrome = process.env.CHROME || "/usr/local/bin/google-chrome";
const port = 18988;
const dir = await mkdtemp(path.join(tmpdir(), "hb-overhaul-browser-"));
const child = spawn(process.execPath, ["host/dev-server.mjs"], {
  cwd: path.resolve(path.dirname(new URL(import.meta.url).pathname), ".."),
  env: {
    ...process.env,
    PORT: String(port),
    HB_STORE_DIR: dir,
    PUBLISH_TEST_MODE: "1",
    PAYWALL_MODE: "test",
    ADMIN_SECRET: "dev-admin-secret"
  },
  stdio: ["ignore", "pipe", "pipe"]
});
child.stderr.on("data", (d) => process.stderr.write(d));
await new Promise((resolve, reject) => {
  const t = setTimeout(() => reject(new Error("server timeout")), 12000);
  child.stdout.on("data", (d) => {
    if (String(d).includes("listening")) {
      clearTimeout(t);
      resolve();
    }
  });
});

const base = "http://127.0.0.1:" + port;
const results = [];
const check = (name, ok, detail = "") => {
  results.push({ name, pass: !!ok, ...(detail ? { detail } : {}) });
  if (!ok) {
    console.error("FAIL:", name, detail);
    process.exitCode = 1;
  } else {
    console.log("PASS:", name);
  }
};

let browser;
const errors = [];
try {
  browser = await puppeteer.launch({
    executablePath: chrome,
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"]
  });

  // Seed a 3-kid family (Will, Maryn, Sam) so C1 (3+ kids -> .kid-jump bar) is exercised too.
  const seedCtx = await browser.createBrowserContext();
  const seedPage = await seedCtx.newPage();
  await seedPage.goto(base + "/?build=1", { waitUntil: "networkidle2" });
  const seeded = await seedPage.evaluate(async () => {
    const post = async (p, body) => (await fetch(p, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body)
    })).json();
    const email = "will-parent@example.com";
    const s = await post("/api/auth/start", { email });
    await post("/api/auth/verify", { email, code: s.devCode });
    await post("/api/consent", { consent: true });
    const kids = [
      ["Will", "The Lawn Ranger / Snow Patrol", "both", "will-lawn-ranger"],
      ["Maryn", "Sit, Stay, Play", "pet", "maryn-sit-stay-play"],
      ["Sam", "Sam's Snow Crew", "snow", "sam-snow-crew"]
    ];
    const codes = {};
    for (const [first, bizName, type, slug] of kids) {
      const d = await post("/api/draft", { draft: { first, bizName, type, town: "Lincoln" } });
      const html = `<!DOCTYPE html><html><head><title>${bizName}</title></head><body><!-- hb-public --><h1>${bizName}</h1><script>window.__C=${JSON.stringify({ first, biz: bizName })};</script></body></html>`;
      const p = await post("/api/publish", { slug, html, draftCode: d.code });
      codes[first] = { code: d.code, slug, ok: p.ok };
    }
    return { email, codes };
  });
  await seedCtx.close();
  check("seeded 3-kid family", seeded.codes.Will.ok && seeded.codes.Maryn.ok && seeded.codes.Sam.ok);

  // Test 1: Signed-out phone visits /?draft=<willCode> -> prompted clearly, signs in, opens Will with siteUrl hydrated.
  const ctx1 = await browser.createBrowserContext();
  const phone = await ctx1.newPage();
  phone.on("pageerror", (e) => errors.push("phone: " + String(e)));
  await phone.setViewport({ width: 390, height: 844 });
  await phone.goto(`${base}/?draft=${seeded.codes.Will.code}`, { waitUntil: "networkidle2" });
  await phone.waitForSelector("#acctEmail", { visible: true, timeout: 10000 });
  const signedOutState = await phone.evaluate(() => ({
    title: document.getElementById("accountTitle")?.textContent || "",
    pubHidden: document.getElementById("pubBox")?.hidden,
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
  }));
  check(
    "signed-out /?draft=<code> prompts clearly with one sign-in form and zero overflow",
    /Sign in to open this saved build/.test(signedOutState.title) && signedOutState.pubHidden === true && signedOutState.overflow <= 2,
    JSON.stringify(signedOutState)
  );

  await phone.type("#acctEmail", seeded.email);
  await phone.click("#acctSend");
  await phone.waitForFunction(() => /code is \d{6}/.test(document.getElementById("acctCodeMsg")?.textContent || ""), { timeout: 10000 });
  const otp = await phone.$eval("#acctCodeMsg", (e) => e.textContent.match(/\d{6}/)[0]);
  await phone.type("#acctCode", otp);
  await phone.click("#acctVerify");
  await phone.waitForFunction(() => document.querySelector('input[data-k="first"]')?.value === "Will", { timeout: 15000 });

  const afterDraftSignIn = await phone.evaluate(() => ({
    first: document.querySelector('input[data-k="first"]')?.value,
    biz: document.querySelector('input[data-k="bizName"]')?.value,
    accountView: document.body.classList.contains("account-view"),
    siteUrl: JSON.parse(localStorage.getItem("hustle-builder-v3") || "{}").siteUrl || "",
    editingBar: document.getElementById("editingBar")?.textContent || "",
    headerSignInHidden: document.getElementById("headerSignIn")?.hidden
  }));
  check(
    "signing in from /?draft=<code> immediately opens Will's build with live URL hydrated and editing bar visible",
    afterDraftSignIn.first === "Will" &&
      afterDraftSignIn.biz === "The Lawn Ranger / Snow Patrol" &&
      afterDraftSignIn.accountView === false &&
      afterDraftSignIn.siteUrl.endsWith("/will-lawn-ranger") &&
      /Editing:\s*Will/.test(afterDraftSignIn.editingBar) &&
      afterDraftSignIn.headerSignInHidden === true,
    JSON.stringify(afterDraftSignIn)
  );

  // Test 2: Navigate to /account for the 3-kid family -> C1 Pay buttons MUST be visible!
  await phone.click("#editingToAccount");
  await phone.waitForFunction(() => document.querySelectorAll("#accountSites .acct").length === 3, { timeout: 15000 });
  const threeKidAccount = await phone.evaluate(() => ({
    jumpCount: document.querySelectorAll("#accountSites .kid-jump button").length,
    paySeason: !!document.querySelector('#accountSites [data-pay="season"]'),
    payYear: !!document.querySelector('#accountSites [data-pay="year"]'),
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
  }));
  check(
    "3-kid family on /account displays both kid jump pills and Pay/Renew buttons (C1 fix)",
    threeKidAccount.jumpCount === 3 && threeKidAccount.paySeason && threeKidAccount.payYear && threeKidAccount.overflow <= 2,
    JSON.stringify(threeKidAccount)
  );

  // Test 3: Clicking Edit website on Maryn exits Account View and opens Maryn in builder.
  await phone.evaluate(() => {
    const card = [...document.querySelectorAll("#accountSites .acct")].find((c) => c.querySelector("h3").textContent.startsWith("Maryn"));
    [...card.querySelectorAll(".kid-actions button")].find((b) => b.textContent === "Edit website").click();
  });
  await phone.waitForFunction(() => document.querySelector('input[data-k="first"]')?.value === "Maryn" && !document.body.classList.contains("account-view"), { timeout: 15000 });
  const marynEdit = await phone.evaluate(() => ({
    first: document.querySelector('input[data-k="first"]')?.value,
    biz: document.querySelector('input[data-k="bizName"]')?.value,
    editingBar: document.getElementById("editingBar")?.textContent || "",
    step8Heading: document.querySelector('[data-step="7"] > h2')?.textContent || ""
  }));
  check(
    "Edit website from /account opens Maryn cleanly and restores Step 8 heading",
    marynEdit.first === "Maryn" && marynEdit.biz === "Sit, Stay, Play" && /Maryn/.test(marynEdit.editingBar) && marynEdit.step8Heading === "Ready to share?",
    JSON.stringify(marynEdit)
  );
  await ctx1.close();

  // Test 4: Wrong parent email opening /?draft=<willCode> sees a clear explanation, never silent.
  const ctx2 = await browser.createBrowserContext();
  const wrongPage = await ctx2.newPage();
  wrongPage.on("pageerror", (e) => errors.push("wrongPage: " + String(e)));
  await wrongPage.setViewport({ width: 390, height: 844 });
  await wrongPage.goto(`${base}/?draft=${seeded.codes.Will.code}`, { waitUntil: "networkidle2" });
  await wrongPage.waitForSelector("#acctEmail", { visible: true, timeout: 10000 });
  await wrongPage.type("#acctEmail", "different-parent@example.com");
  await wrongPage.click("#acctSend");
  await wrongPage.waitForFunction(() => /code is \d{6}/.test(document.getElementById("acctCodeMsg")?.textContent || ""), { timeout: 10000 });
  const otp2 = await wrongPage.$eval("#acctCodeMsg", (e) => e.textContent.match(/\d{6}/)[0]);
  await wrongPage.type("#acctCode", otp2);
  await wrongPage.click("#acctVerify");
  await wrongPage.waitForFunction(() => /different-parent@example\.com/.test(document.getElementById("accountMsg")?.textContent || ""), { timeout: 15000 });
  const wrongMsg = await wrongPage.$eval("#accountMsg", (e) => e.textContent);
  check(
    "wrong parent email opening /?draft=<code> sees clear explanation naming their email",
    /different-parent@example\.com/.test(wrongMsg) && /different parent email/i.test(wrongMsg),
    wrongMsg
  );
  await ctx2.close();

  check("zero page errors across overhaul browser checks", errors.length === 0, errors.join(" | "));
} finally {
  if (browser) await browser.close();
  child.kill();
  await rm(dir, { recursive: true, force: true });
}
assert.ok(results.every((r) => r.pass), "some overhaul browser checks failed");
