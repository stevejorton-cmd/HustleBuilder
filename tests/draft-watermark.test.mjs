import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../index.html", import.meta.url), "utf8");
const part = (start, end) => {
  const a = source.indexOf(start);
  const b = source.indexOf(end, a);
  assert.ok(a >= 0 && b > a, `missing slice ${start}..${end}`);
  return source.slice(a, b);
};

test("draftWatermarkNeeded watermarks only unauthenticated pre-publish drafts", () => {
  const fnCode = part("function draftWatermarkNeeded(){", "function renderFlyer(");
  const run = (globals) => {
    const store = new Map(Object.entries(globals.storage || {}));
    const ctx = vm.createContext({
      kidEditActive: () => !!globals.kidEdit,
      pubSession: () => globals.session || null,
      pubToken: () => globals.token || "",
      localStorage: { getItem: (k) => (store.has(k) ? store.get(k) : null) }
    });
    return vm.runInContext(fnCode + "\ndraftWatermarkNeeded();", ctx);
  };

  assert.equal(run({}), true, "signed-out pre-publish draft gets watermark");
  assert.equal(run({ session: { email: "parent@example.com" } }), false, "signed-in parent gets clean export");
  assert.equal(run({ token: "tok_123" }), false, "authenticated token gets clean export");
  assert.equal(run({ kidEdit: true }), false, "kid edit link on live parent page gets clean export");
  assert.equal(run({ storage: { "hb-export-deadline": "2027-01-01T00:00:00Z" } }), false, "published account deadline defers to allowBusinessExport");
});

test("drawDraftWatermark renders the DRAFT label without throwing and wires into Flyers and Poster Studio", () => {
  const calls = [];
  const ctx2d = {
    save() {}, restore() {}, translate() {}, rotate() {},
    strokeText(t) { calls.push(["stroke", t]); },
    fillText(t) { calls.push(["fill", t]); },
    fillRect(x, y, w, h) { calls.push(["rect", x, y, w, h]); }
  };
  const fnCode = part("function draftWatermarkNeeded(){", "function renderFlyer(");
  vm.runInNewContext(fnCode + "\ndrawDraftWatermark(ctx, 850, 1100);", { ctx: ctx2d });
  assert.ok(calls.some(([k, t]) => k === "fill" && /DRAFT — publish free at hustlebuilder\.org/.test(t)));
  assert.ok(calls.some(([k, x, y, w, h]) => k === "rect" && w === 850 && y < 1100 && h >= 24));
  assert.match(source, /function renderFlyer\(scale\)\{[\s\S]*?drawDraftWatermark\(ctx,d\.w,d\.h\)/);
  assert.match(source, /function renderPoster\(scale\)\{[\s\S]*?drawDraftWatermark\(ctx,PW,PH\)/);
});
