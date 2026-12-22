// Rebuilds the two sample pages in host/demo from the real page generator and
// the seasonal example rates, so the sample always looks like a real page.
// Run it after changing host/lib/site-gen.mjs or config/season.js:
//   node scripts/build-demo.mjs
import { readFile, writeFile } from "node:fs/promises";
import "../config/season.js";
import { renderSiteHtml, sanitizeSiteCfg } from "../host/lib/site-gen.mjs";

const one = (html, from, to) => {
  if (html.split(from).length !== 2) throw new Error("Expected once: " + String(from).slice(0, 80));
  return html.replace(from, () => to);
};
const week = [0, 1, 1, 1, 1, 1, 1].map((on) => ({ on: !!on, from: "16:00", to: "20:00" }));
for (const [id, type, work] of [["fall", "prep", "yard work"], ["snow", "snow", "snow removal"]]) {
  const file = new URL("../host/demo/taylor-" + id + ".html", import.meta.url);
  const before = await readFile(file, "utf8");
  const view = globalThis.HB_SEASON_FILE.seasonView(id);
  let html = renderSiteHtml(sanitizeSiteCfg({
    type, theme: "hustle", palette: "mower", look: "day", first: "Taylor", biz: view.biz, town: "Your neighborhood",
    tagline: before.match(/<p class="tag">([^<]*)<\/p>/)[1],
    about: "I’m Taylor. I help neighbors with " + work + ". A parent confirms every job.",
    promise: "If something isn't right, tell my parent.", snowTrigger: "2",
    services: view.rates.map((r) => ({ n: r.n, p: r.p })), days: week.map((d) => d.on), sched: week
  }, { forcedPublish: null }));
  // The sample's own notice, styles, fonts and script carry over unchanged.
  const keep = (re) => { const m = before.match(re); if (!m) throw new Error("Missing in the old sample: " + re); return m[0]; };
  const notice = keep(/<aside class="demo-notice"[\s\S]*?<\/aside>/);
  const styles = keep(/<style>\.demo-notice[\s\S]*?<\/style>/);
  const script = keep(/<script>\(function\(\)\{var name=document\.getElementById\('nm'\)[\s\S]+?<\/script>/).replace("(service?service.value:'a job')", "((service&&service.value)||'a job')");
  const send = keep(/<p class="demo-note">[\s\S]*?<\/p><button[^>]*id="demoRequest">[\s\S]*?<\/button><p id="demoRequestResult"[^>]*><\/p>/);
  html = one(html, '<meta charset="utf-8">', '<meta charset="utf-8"><meta name="robots" content="noindex, nofollow">');
  const fonts = (before.match(/@font-face\{font-family:"Barlow[^}]*\}/g) || []).join("\n");
  if (!fonts) throw new Error("Missing the sample's fonts");
  html = one(html, "</head>", "<style>" + fonts + "</style>" + styles + "</head>");
  html = one(html, "<body>", "<body>" + notice);
  html = one(html, "Serving Your neighborhood", "Serving your neighborhood.");
  html = one(html, '<p class="small">This is a draft preview. A parent publishes the website at Go live to enable booking requests.</p>', send);
  html = one(html, "<!--hb-ask-->", "");
  html = html.replace("</body></html>", () => script + "</body></html>");
  await writeFile(file, html);
  console.log("taylor-" + id, html.length);
}
