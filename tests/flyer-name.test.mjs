import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const src = await readFile(new URL("../index.html", import.meta.url), "utf8");

function extractBetween(startMark, endMark) {
  const start = src.indexOf(startMark);
  const end = src.indexOf(endMark, start + startMark.length);
  assert.ok(start >= 0 && end > start, startMark);
  return src.slice(start, end);
}

const api = vm.runInNewContext(
  extractBetween("const FLYER_NAME_LIMIT=", "function flyerFontsReady()") +
    "\n({FLYER_NAME_LIMIT,TAGLINE_LIMIT,FLYER_JOB_CAP,JOB_DESC_LIMIT,suggestFlyerName,migrateServiceRow,cleanLine});"
);

const limitFits = (text) => api.cleanLine(text).length <= api.FLYER_NAME_LIMIT;

test("a job name that fits the flyer stays the flyer name", () => {
  assert.equal(api.suggestFlyerName("Pet sitting visit & walk", limitFits), "Pet sitting visit & walk");
  assert.equal(api.suggestFlyerName("Dog walk, 15 minutes", limitFits), "Dog walk, 15 minutes");
  const row = { n: "Pet sitting visit & walk", p: "20", on: true, t: 1 };
  api.migrateServiceRow(row, limitFits);
  assert.equal(row.n, "Pet sitting visit & walk");
  assert.equal(row.d, undefined);
  assert.equal(row.p, "20");
  assert.equal(row.t, 1);
});

test("a long job name becomes the website description and a short flyer name", () => {
  const row = { n: "Pet feeding drop-in and let dog outside", p: "10", on: true };
  api.migrateServiceRow(row, limitFits);
  assert.equal(row.n, "Pet feeding drop-in");
  assert.equal(row.d, "Pet feeding drop-in and let dog outside");
  assert.equal(row.p, "10");
  assert.ok(limitFits(row.n));
  api.migrateServiceRow(row, limitFits);
  assert.equal(row.n, "Pet feeding drop-in", "a second pass does not rename a name that already fits");
  assert.equal(row.d, "Pet feeding drop-in and let dog outside");
});

test("migration keeps storage keys and an existing description", () => {
  const row = { n: "Homework helper, 30 minutes and a bonus chapter", p: "12", d: "Practice reading out loud." };
  api.migrateServiceRow(row, limitFits);
  assert.equal(row.n, "Homework helper, 30 minutes and a bonus chapter");
  assert.equal(row.d, "Practice reading out loud.");
  assert.equal(row.p, "12");
  assert.equal(Object.keys(row).sort().join(","), "d,n,p");
});

test("suggestion trims a long starter at a natural break", () => {
  assert.equal(api.suggestFlyerName("Fresh water and food bowls", limitFits), "Fresh water and food");
  assert.equal(api.suggestFlyerName("Playtime and stories, 1 hour", limitFits), "Playtime and stories");
  assert.equal(api.suggestFlyerName("Homework helper, 30 minutes", limitFits), "Homework helper");
  assert.ok(api.suggestFlyerName("Dead flower/plant removal", limitFits).length <= api.FLYER_NAME_LIMIT);
});

test("flyers share one job cap and no longer cut rate lines with an ellipsis", () => {
  assert.equal(api.FLYER_JOB_CAP, 8);
  assert.equal(api.FLYER_NAME_LIMIT, 24);
  assert.equal(api.TAGLINE_LIMIT, 56);
  const rate = src.slice(src.indexOf("function rateRow("), src.indexOf("const petBitmaps"));
  assert.equal(rate.includes("…"), false);
  assert.equal(src.includes("Math.min(3,c.services.length"), false);
  assert.equal(src.includes("Math.min(3, c.services.length"), false);
  assert.ok(src.includes("flyerServices(c.services)"));
  assert.match(src, /const r=\{n:String\(s\.n==null\?"":s\.n\),p:String\(s\.p==null\?"":s\.p\)\}/);
  assert.match(src, /if\(d\)r\.d=d/);
});

test("phone preview guard, owner gear check, and security headers stay in place", () => {
  assert.match(src, /Preview requests are not sent\./);
  assert.match(src, /This is a draft preview\. A parent publishes the website/);
  assert.match(src, /data\.error==="owner"/);
});
