import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../index.html", import.meta.url), "utf8");

function extractFn(name) {
  const lines = source.split("\n");
  const start = lines.findIndex((line) => new RegExp("^function " + name + "\\b").test(line));
  assert.ok(start >= 0, name);
  let depth = 0;
  let begun = false;
  for (let i = start; i < lines.length; i++) {
    for (const ch of lines[i]) {
      if (ch === "{") { depth++; begun = true; }
      else if (ch === "}") {
        depth--;
        if (begun && depth === 0) return lines.slice(start, i + 1).join("\n");
      }
    }
  }
  assert.fail("unclosed " + name);
}

const context = vm.createContext({});
vm.runInContext(
  [extractFn("cineUrl"), extractFn("petSrc"), extractFn("petHeroPick"), extractFn("studioSceneFile")].join("\n"),
  context
);

test("a skyline cine scene for one pet uses that animal, not a lawn photo", () => {
  assert.match(context.studioSceneFile("pet", "cine-dusk", ["cat"]), /pet-hero-cat\.webp/);
  assert.match(context.studioSceneFile("pet", "cine-day", ["fish"]), /pet-hero-fish\.webp/);
  assert.match(context.studioSceneFile("pet", "cine-dusk", ["bird"]), /pet-hero-bird\.webp/);
  assert.match(context.studioSceneFile("pet", "cine-dusk", ["small"]), /pet-hero-small\.webp/);
  assert.match(context.studioSceneFile("pet", "cine-dusk", ["dog", "cat"]), /pet-hero-both\.webp/);
  assert.match(context.studioSceneFile("pet", "cine-dusk", ["dog"]), /\/assets\/v5\/pet\.jpg/);
  assert.match(context.studioSceneFile("lawn", "cine-dusk", []), /scenes\/dusk-lawn\.jpg/);
  assert.equal(context.studioSceneFile("pet", "cine-dusk", ["fish", "bird"]), context.cineUrl("pet", "dusk"));
});
