import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
const genSrc = await readFile(new URL("../host/lib/site-gen.mjs", import.meta.url), "utf8");

test("phone controls used with a thumb are at least 44px and kid names can wrap", () => {
  assert.match(html, /\.parents-link\{[^}]*min-height:44px/);
  assert.match(html, /\.modes button\{[^}]*min-height:44px/);
  assert.match(html, /\.top \.modes button\{flex:1;min-height:44px\}/);
  assert.match(html, /@media\(max-width:380px\)\{\.top \.modes button\{min-height:44px\}\}/);
  assert.match(html, /\.kidbar-pill,\.kidbar button\{[^}]*min-height:44px/);
  assert.match(html, /\.kidbar-pill,\.kidbar button\{[^}]*white-space:normal/);
  assert.match(html, /\.kidbar-pill,\.kidbar button\{[^}]*overflow-wrap:anywhere/);
  assert.match(genSrc, /\.day\{[^}]*min-width:44px;min-height:44px/);
});
