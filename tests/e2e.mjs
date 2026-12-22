import { extractBuilderParts, demoCfg } from "./site-fixture.mjs";
import { spawn } from "child_process";
import { mkdtemp, rm } from "fs/promises";
import { tmpdir } from "os";
import path from "path";
import puppeteer from "puppeteer-core";

const chrome = process.env.CHROME || "/usr/local/bin/google-chrome";
const port = Number(process.env.PORT || 8799);
const dir = await mkdtemp(path.join(tmpdir(), "hb-e2e-"));
const out = process.env.SHOTS || "/tmp/qa-host";
await import("fs/promises").then((fs) => fs.mkdir(out, { recursive: true }));

const child = spawn(process.execPath, ["host/dev-server.mjs"], {
  cwd: path.resolve(path.dirname(new URL(import.meta.url).pathname), ".."),
  env: { ...process.env, PORT: String(port), HB_STORE_DIR: dir, PUBLISH_TEST_MODE: "1", PAYWALL_MODE: "test", ADMIN_SECRET: "dev-admin-secret" },
  stdio: ["ignore", "pipe", "pipe"]
});
child.stderr.on("data", (d) => process.stderr.write(d));
await new Promise((resolve, reject) => {
  const t = setTimeout(() => reject(new Error("server timeout")), 10000);
  child.stdout.on("data", (d) => {
    if (String(d).includes("listening")) { clearTimeout(t); resolve(); }
  });
});

const browser = await puppeteer.launch({
  executablePath: chrome,
  headless: "new",
  protocolTimeout: 120000,
  args: ["--no-sandbox", "--disable-dev-shm-usage"]
});
const base = "http://127.0.0.1:" + port;
const fails = [];
function check(name, ok, detail) {
  console.log((ok ? "PASS" : "FAIL") + " " + name + (detail ? " " + detail : ""));
  if (!ok) fails.push(name + " " + detail);
}
// The builder has fixed navigation above and below its scrolling content.
// Puppeteer's basic click only checks viewport bounds, not those overlays.
async function clickControl(page, selector) {
  await page.waitForSelector(selector, { visible: true });
  await page.$eval(selector, el => el.scrollIntoView({ block: "center", behavior: "instant" }));
  await page.waitForFunction(selector => {
    const el = document.querySelector(selector), r = el.getBoundingClientRect();
    return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
  }, {}, selector);
  await page.click(selector);
}

try {
  const page = await browser.newPage();
  const logs = [];
  page.on("pageerror", (e) => logs.push(String(e).slice(0, 180)));
  await page.setViewport({ width: 1366, height: 768 });
  await page.goto(base + "/", { waitUntil: "domcontentloaded" });
  await page.evaluate(() => { const el = document.getElementById("intro"); const b = document.getElementById("introSkip"); if (el && !el.hidden && b) b.click(); const kid = document.getElementById("parentsKid"); if (kid) kid.click(); });
  await page.click("#next");
  await page.type('input[data-k="first"]', "Sam");
  await page.type('input[data-k="town"]', "Elkhorn");
  for (let i = 0; i < 2; i++) await page.click("#next");
  await page.evaluate(() => document.querySelectorAll("#days button")[1].click());
  await page.click("#next");
  // Five steps reach Go live; the rest are optional extras that come back to it.
  await clickControl(page, "#extrasBox > summary");
  await clickControl(page, '[data-extra="4"]');
  await page.type('input[data-k="phone"]', "4025550148");
  await page.click("#next");
  check("an extra returns to Go live", (await page.$eval("#plabel", (e) => e.textContent)) === "Step 5 of 5");
  await clickControl(page, '[data-extra="5"]');
  await page.type("#tagline", "Clean edges.");
  await clickControl(page,'section[data-step="5"] details.help > summary');
  await clickControl(page,'#siteFonts button:nth-child(3)');
  check('first draft selects Anton through the website font control',await page.$eval('#siteFonts button:nth-child(3)',el=>el.textContent==='Anton'&&el.getAttribute('aria-pressed')==='true'));
  await page.click("#next");
  await page.waitForSelector("#pubEmail");
  check("on publish step", (await page.$eval("#plabel", (e) => e.textContent)) === "Step 5 of 5");
  const ov = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  check("desktop overflow", ov.sw <= ov.cw + 2, JSON.stringify(ov));
  await page.evaluate(() => document.getElementById("pubEmail").scrollIntoView({ block: "center", behavior: "instant" }));
  if(process.env.SHOTS) await page.screenshot({ path: path.join(out, "publish_desktop.png") });
  await page.type("#pubEmail", "parent@example.com");
  await clickControl(page, "#parentHere > summary");
  // The parent looks first; only then does it ask for an email.
  check("the parent sees the page before any form", await page.evaluate(() => /Shovel|Mow/.test(document.getElementById("approveSummary").textContent) && !document.getElementById("pubSend").checkVisibility()));
  await clickControl(page, "#approveLooks");
  // Exercise the real parent acknowledgement instead of bypassing its gate.
  await clickControl(page, "#pubSend");
  check("sign-in requires parent acknowledgement", /Check the box/.test(await page.$eval("#pubCodeMsg", el => el.textContent)));
  await clickControl(page, "#parentOwner");
  check("parent acknowledgement is checked", await page.$eval("#parentOwner", el => el.checked));
  await clickControl(page, "#pubSend");
  try {
    await page.waitForFunction(() => /code is \d{6}/.test(document.getElementById("pubCodeMsg").textContent));
  } catch (error) {
    console.log("sign-in diagnostic", await page.evaluate(() => ({
      message: document.getElementById("pubCodeMsg").textContent.replace(/\d{6}/g, "[code]"),
      emailEntered: !!document.getElementById("pubEmail").value,
      parentPanelOpen: document.getElementById("parentHere").open
    })), logs);
    throw error;
  }
  const code = (await page.$eval("#pubCodeMsg", (e) => e.textContent)).match(/(\d{6})/)[1];
  await page.type("#pubCode", code);
  await clickControl(page, "#pubVerify");
  await page.waitForSelector("#pubReady:not([hidden])");
  await clickControl(page, "#agreeNext");
  check("nobody moves on without the parent notice", /check the box/.test(await page.$eval("#pubErr", (el) => el.textContent)) && !(await page.$eval("#pubGo", (el) => el.checkVisibility())));
  check("consent is never pre-checked", await page.$eval("#pubConsent", (el) => !el.checked));
  await clickControl(page, "#pubConsent");
  await clickControl(page, "#agreeNext");
  check("the free trial is the main button and paying is second", await page.evaluate(() => { const go = document.getElementById("pubGo"), buy = document.getElementById("buySeason"); return go.checkVisibility() && buy.checkVisibility() && !go.classList.contains("ghost") && buy.classList.contains("ghost") && go.getBoundingClientRect().top < buy.getBoundingClientRect().top; }));
  const cardNote = await page.$eval("#cardCheckNote", (el) => el.textContent);
  check("publish explains the card charge, refund and bank timing", /\$0\.50 card charge/.test(cardNote) && /same card/.test(cardNote) && /bank may take time/.test(cardNote) && /trial stays free/i.test(cardNote), cardNote);
  check("publish button names the charge and refund", /\$0\.50 card charge, then refund/.test(await page.$eval("#pubGo", (el) => el.textContent)));
  await clickControl(page,"#parentVerificationWhy > summary");
  check("parent verification explanation opens",await page.$eval("#parentVerificationWhy",el=>el.open&&/adult is approving and managing/.test(el.textContent)));
  await page.keyboard.press("Enter");
  check("parent verification explanation closes with the keyboard",await page.$eval("#parentVerificationWhy",el=>!el.open));
  await clickControl(page, "#linkFold > summary");
  await page.click("#pubSlug", { clickCount: 3 });
  await page.type("#pubSlug", "sam-yard");
  const firstPublishRequest=page.waitForRequest(request=>request.url()===base+'/api/publish'&&request.method()==='POST');
  await clickControl(page, "#pubGo");
  try {
    await page.waitForFunction(() => /Published/.test(document.getElementById("pubOk").textContent), { timeout: 20000 });
  } catch (err) {
    console.log("pubErr", await page.$eval("#pubErr", (e) => e.textContent));
    console.log("pubOk", await page.$eval("#pubOk", (e) => e.textContent));
    console.log("goDisabled", await page.$eval("#pubGo", (e) => e.disabled + " " + e.hidden));
    console.log("pageerrors", logs);
    throw err;
  }
  const displaySession=await page.evaluate(()=>JSON.parse(localStorage.getItem('hb-parent-session')));
  check('v4 keeps bearer tokens out of localStorage',!displaySession.token);
  const cookies=await page.cookies();
  check('v4 HttpOnly session cookie exists',cookies.some(c=>c.name==='hb_session'&&c.httpOnly&&c.secure));
  const cookieMe=await page.evaluate(async()=>{const r=await fetch('/api/me');return {status:r.status,data:await r.json()};});
  check('v4 cookie alone authenticates in browser',cookieMe.status===200&&cookieMe.data.email==='parent@example.com');
  const url = await page.$eval("#pubUrl", (a) => a.href);
  check("stable url", url === base + "/sam-yard", url);
  const firstPublishBody=JSON.parse((await firstPublishRequest).postData());
  const binding=await page.evaluate(async()=>{
    const code=localStorage.getItem('hb-draft');
    const draft=await fetch('/api/draft/'+encodeURIComponent(code)).then(r=>r.json());
    const gear=await fetch('/api/gear?slug=sam-yard').then(r=>r.json());
    return {code,draft:draft.draft,business:gear.businesses?.find(b=>b.slug==='sam-yard')};
  });
  check('first UI publish binds its saved draft to matching parent gear',/^[a-z0-9]{8}$/.test(binding.code||'')&&firstPublishBody.draftCode===binding.code&&binding.draft?.siteFont==='anton'&&binding.business?.brand.font===binding.draft.siteFont&&binding.business?.brand.kidName===binding.draft.first&&binding.business?.brand.businessName===firstPublishBody.cardTitle&&binding.business?.brand.source==='draft');
  if(process.env.SHOTS) await page.screenshot({ path: path.join(out, "published_desktop.png") });

  const site = await browser.newPage();
  site.on("console",m=>{if(m.type()==="error")console.log("site console:",m.text());});
  site.on("pageerror",e=>console.log("site pageerror:",String(e)));
  await site.setViewport({ width: 390, height: 844 });
  await site.goto(url, { waitUntil: "domcontentloaded" });
  const h1 = await site.$eval("h1", (e) => e.textContent);
  check("live h1", /Sam/.test(h1), h1);
  const phoneOv = await site.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  check("phone site overflow", phoneOv.sw <= phoneOv.cw + 2, JSON.stringify(phoneOv));
  await site.evaluate(() => document.getElementById("book").scrollIntoView({ block: "start", behavior: "instant" }));
  if(process.env.SHOTS) await site.screenshot({ path: path.join(out, "live_phone_book.png") });
  const day = await site.evaluate(() => {
    const b = [...document.querySelectorAll(".day")].find((el) => !el.disabled);
    if (!b) return "";
    b.click();
    return b.textContent;
  });
  check("open day", !!day, day);
  await site.evaluate(() => document.querySelector('.rates input[name="job"]').click());
  await site.type("#nm", "Riley");
  await site.type("#ct", "402-555-0199");
  await site.type("#addr", "999 Secret Lane");
  await site.waitForFunction(()=>true,{polling:100});
  await new Promise(r=>setTimeout(r,2700));
  await site.click("#sendHost");
  try{await site.waitForFunction(() => /Request sent/.test(document.getElementById("sentBox").textContent),{timeout:15000});}catch(e){console.log("booking status:",await site.$eval("#sentBox",el=>el.textContent));throw e;}
  const sent = await site.$eval("#sentBox", (e) => e.textContent);
  check("booking sent", /Request sent/.test(sent), sent.slice(0, 80));
  const stored = await fetch(url).then((r) => r.text());
  check("address not stored on page", !stored.includes("999 Secret Lane"));
  if(process.env.SHOTS) await site.screenshot({ path: path.join(out, "live_phone_sent.png") });

  await page.setViewport({ width: 390, height: 844 });
  await page.evaluate(() => document.getElementById("pubBox").scrollIntoView({ block: "start", behavior: "instant" }));
  const pov = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, step: document.getElementById("plabel").textContent }));
  check("phone builder overflow", pov.sw <= pov.cw + 2, JSON.stringify(pov));
  if(process.env.SHOTS) await page.screenshot({ path: path.join(out, "publish_phone.png") });

  const again = await page.evaluate(async (liveUrl) => {
    const session = JSON.parse(localStorage.getItem("hb-parent-session"));
    const html = (await fetch(liveUrl).then((r) => r.text())).replace("Clean edges.", "Fresh cut.");
    const res = await fetch(location.origin + "/api/publish", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "" },
      body: JSON.stringify({ slug: session.slug, html })
    });
    return res.json();
  }, url);
  check("republish same url", again.ok && again.url === url, JSON.stringify(again));
  await site.reload({ waitUntil: "domcontentloaded" });
  const tag = await site.$eval(".tag", (e) => e.textContent);
  check("republish content", /Fresh cut/.test(tag), tag);
  check("console", logs.length === 0, logs.join(" | "));
  // Render with the same source extractor as the unit tests and the real embedded fonts.
  const fs = await import("fs/promises");
  const source = await fs.readFile(new URL("../index.html",import.meta.url),"utf8");
  const libs = await fs.readFile(new URL("../assets/print-libs.js",import.meta.url),"utf8");
  const fontData = JSON.parse(libs.slice("const FONT_DATA=".length,libs.indexOf(";\n")));
  const fontCss = source.match(/<style id="fontcss">([\s\S]*?)<\/style>/)[1];
  const {genSite} = extractBuilderParts(source,fontData,fontCss);
  const styled = await browser.newPage();
  for(const theme of ["hustle","neighbor"]) {
    for(const type of ["lawn","snow","both","prep","odd","wash","help","tutor","sit","other","pet"]) {
      const html = genSite(demoCfg({theme,type,palette:theme === "neighbor" ? "forest" : "mower",font:theme === "neighbor" ? "fredoka" : "",art:"cine-dusk",biz:"Taylor's Neighborhood Services",publicUrl:base,services:[{n:"A longer neighborhood service name",p:"25"}]}));
      await styled.goto(base + "/privacy");
      await styled.setContent(html,{waitUntil:"networkidle0"});
      for(const width of [320,390,1366]) {
        await styled.setViewport({width,height:844});
        const result = await styled.evaluate(() => ({
          theme:document.documentElement.dataset.theme,
          overflow:document.documentElement.scrollWidth > innerWidth + 2,
          image:!!document.querySelector(".hero img")?.naturalWidth,
          booking:!!document.querySelector("#cal") && !!document.querySelector("#svc"),
          honeypot:(()=>{const input=document.getElementById("hp"),wrap=input?.closest(".hp");return !!wrap&&wrap.getBoundingClientRect().right<0&&wrap.getBoundingClientRect().width<=1&&input.tabIndex===-1&&wrap.getAttribute("aria-hidden")==="true";})(),
          title:document.querySelector("h1").getBoundingClientRect().right <= innerWidth + 2,
          offenders:document.documentElement.scrollWidth > innerWidth + 2 ? [...document.body.querySelectorAll("*")].filter(e=>e.getBoundingClientRect().right > innerWidth + 2).slice(0,6).map(e=>({tag:e.tagName,cls:e.className,right:Math.round(e.getBoundingClientRect().right)})) : []
        }));
        check("style " + theme + " " + type + " " + width,result.theme === theme && !result.overflow && result.image && result.booking && result.title && result.honeypot,JSON.stringify(result));
      }
    }
  }
  // Legacy spam-trap geometry depends only on the generated inline HTML/CSS.
  // Isolate it from the preceding live document and block asset/booking requests:
  // a slow or unavailable demo host must not decide whether this layout passes.
  const legacy = await browser.newPage();
  await legacy.setRequestInterception(true);
  legacy.on("request", request => request.abort());
  for(const theme of ["", "bold", "clean", "paper", "sport", "friendly", "midnight", "retro"]){
    await legacy.setContent(genSite(demoCfg({theme,type:"pet",publicUrl:base})),{waitUntil:"domcontentloaded"});
    await legacy.setViewport({width:390,height:844});
    const trap=await legacy.evaluate(()=>{const input=document.getElementById("hp"),wrap=input.closest(".hp");return {offscreen:wrap.getBoundingClientRect().right<0,clipped:wrap.getBoundingClientRect().width<=1,hiddenFromAT:wrap.getAttribute("aria-hidden")==="true",skipTab:input.tabIndex===-1};});
    check("honeypot legacy "+(theme||"default Energy"),Object.values(trap).every(Boolean),JSON.stringify(trap));
  }
  await legacy.close();
  await styled.close();

} finally {
  await browser.close();
  child.kill("SIGTERM");
  await rm(dir, { recursive: true, force: true });
}
if (fails.length) {
  console.error(fails.join("\n"));
  process.exit(1);
}
console.log("e2e ok");
