import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { renderSiteHtml, sanitizeSiteCfg } from "../host/lib/site-gen.mjs";
import { stripParentContact } from "../host/lib/preview.mjs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const page = () => renderSiteHtml(sanitizeSiteCfg({ first: "Maya", biz: "Maya Snow", type: "snow", town: "Elkhorn", services: [{ n: "Shovel", p: "10" }] }, { forcedPublish: { slug: "maya", book: "https://x.test/api/book", url: "https://x.test/maya" } }));
const HOUR = "var en=new Date(st.getTime()+36e5);";

test("a neighbor's Google Calendar event keeps its one-hour length after contact details are removed", () => {
  assert.ok(stripParentContact(page()).includes(HOUR));
});
test("pages saved with the old hour, or with the hour already stripped, are repaired when served", () => {
  for (const old of ["var en=new Date(st.getTime()+3600000);", "var en=new Date(st.getTime());"]) {
    const saved = page().replace(HOUR, old);
    assert.ok(saved.includes(old));
    assert.ok(stripParentContact(saved).includes(HOUR), old);
  }
});
test("no media query shows the Flyers screen outside Flyers mode", () => {
  const rules = [...html.matchAll(/([^{}]*#flyers)\{([^}]*)\}/g)].filter((m) => /display:(?!none)/.test(m[2]));
  assert.ok(rules.length >= 1);
  for (const m of rules) assert.match(m[1], /body\.flyers-on #flyers$/);
  assert.match(html, /body\.flyers-on #flyers\{display:flex/);
});
test("painting a build rewrites the announcement for that kid", () => {
  const body = html.slice(html.indexOf("function paintCurrentBuild(){"), html.indexOf("function confirmStartNew"));
  assert.match(body, /paintShare\(\)/);
  assert.match(html, /function paintShare\(\)\{shareEdited=false;applyShare\(\);\}/);
});
test("the step progress bar has an accessible name", () => {
  assert.match(html, /id="seg" role="progressbar" aria-label="[^"]+"/);
});
test("Ink saver posters never put white text on their unfilled bands", () => {
  const ink = html.match(/if\(p\.bg==="ink"\)return (\{[^}]*\})/)[1];
  assert.match(ink, /onAcc:"#111111"/);
  // Anything drawn in fixed white sits on a band that Ink saver does fill.
  assert.match(html, /ctx\.fillStyle=t\.inkSaver\?"#111":t\.acc;ctx\.fillRect\(m\+18,m\+18,tw-36,78\)/);
});
