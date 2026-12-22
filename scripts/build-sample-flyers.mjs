// Draws the three sample flyers on the parents page with the builder's own
// flyer code, so the picture is exactly what a kid can print. Run it after
// changing the full-page flyer or config/season.js (needs Chrome):
//   CHROME=/path/to/chrome node scripts/build-sample-flyers.mjs
import { spawn } from "node:child_process";
import { writeFile } from "node:fs/promises";
import puppeteer from "puppeteer-core";

const root = new URL("..", import.meta.url), port = 8939;
const child = spawn(process.execPath, ["host/dev-server.mjs"], { cwd: root, env: { ...process.env, PORT: String(port), PUBLISH_TEST_MODE: "1" }, stdio: ["ignore", "pipe", "inherit"] });
let browser;
try {
  await new Promise((ok) => child.stdout.on("data", (d) => String(d).includes("listening") && ok()));
  browser = await puppeteer.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox"] });
  for (const [mode, name] of [["winter", "snow"], ["summer", "lawn"], ["fall", "prep"]]) {
    const page = await (await browser.createBrowserContext()).newPage();
    await page.setViewport({ width: 1366, height: 900 });
    await page.evaluateOnNewDocument((m) => localStorage.setItem("hb-season-mode", m), mode);
    await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: "networkidle0" });
    await page.waitForFunction(() => document.getElementById("exampleFlyer").dataset.photo === "1");
    const url = await page.$eval("#exampleFlyer", (el) => el.toDataURL("image/jpeg", 0.84));
    await writeFile(new URL(`assets/v5/flyer-${name}.jpg`, root), Buffer.from(url.split(",")[1], "base64"));
    console.log("flyer-" + name + ".jpg", await page.$eval("#exampleFlyer", (el) => el.getAttribute("aria-label")));
  }
} finally { await browser?.close(); child.kill(); }
