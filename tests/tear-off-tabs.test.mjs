import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const src = await readFile(new URL("../index.html", import.meta.url), "utf8");

function extractFn(name) {
  const lines = src.split("\n");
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

const { tearOffTabLayout } = vm.runInNewContext(extractFn("tearOffTabLayout") + "\n({ tearOffTabLayout });");

// Condensed display type runs about 0.45em per capital; the URL face is wider.
function measure(text, size, role) {
  const ratio = role === "name" ? 0.45 : 0.48;
  const inkW = String(text).length * size * ratio;
  const ascent = size * (role === "name" ? 0.8 : 0.72);
  const descent = role === "name" ? 0 : size * 0.18;
  return { inkW, inkH: ascent + descent, ascent, descent, left: role === "name" && text ? 1 : 0, right: inkW, width: inkW };
}

function layout(name, url) {
  return tearOffTabLayout(name, url || "hustlebuilder.org/nathanael", 96.25, measure);
}

test("tear-off tabs keep a fixed QR block that text cannot enter", () => {
  for (const name of ["Sam's Lawn", "Around the Black Dog Walking", "Around the Black Dog Walking and Neighborhood Care"]) {
    const box = layout(name);
    assert.equal(box.qr.size, 76);
    assert.ok(box.clip.y >= box.qr.y + box.qr.size, name);
    assert.ok(box.qr.x >= 0 && box.qr.x + box.qr.size <= 96.25, name);
    assert.equal(box.url, "hustlebuilder.org/nathanael");
    assert.equal(box.url.includes("…"), false);
    // A long address wraps after a slash or hyphen. It never prints under 9 pt.
    assert.ok(box.urlSize >= 13, name);
    assert.equal(box.urlDraws.map((line) => line.text).join(""), box.url);
    for (const line of box.urlDraws) assert.ok(measure(line.text, box.urlSize, "url").inkW <= box.fitLen, name);
    for (const line of box.nameLines) {
      assert.ok(measure(line, box.nameSize, "name").inkW <= box.fitLen + 0.01, name + " " + line);
      assert.ok(line.length > 0, name);
    }
  }
});

test("a short name stays one large line and a long name is two bold lines", () => {
  const shortName = "Sam's Lawn";
  const short = layout(shortName);
  assert.equal(short.nameLines.length, 1);
  assert.equal(short.nameLines[0].replace(/['’]/g, ""), shortName.toUpperCase().replace(/['’]/g, ""));
  assert.ok(short.nameSize >= 24, String(short.nameSize));

  const long = layout("Around the Black Dog Walking");
  assert.equal(long.nameLines.join(" | "), "AROUND THE BLACK | DOG WALKING");
  assert.ok(long.nameSize >= 18, String(long.nameSize));
  const longWidths = long.nameLines.map((line) => measure(line, long.nameSize, "name").inkW);
  assert.ok(Math.abs(longWidths[0] - longWidths[1]) <= Math.max(...longWidths) * 0.45);

  const extreme = layout("Around the Black Dog Walking and Neighborhood Care");
  assert.equal(extreme.nameLines.length, 2);
  assert.ok(extreme.nameLines.join(" ").startsWith("AROUND"));
  for (const line of extreme.nameLines) assert.ok(measure(line, extreme.nameSize, "name").inkW <= extreme.fitLen + 0.01);

  const word = layout("Supercalifragilisticexpialidociouswalkingserviceco");
  assert.equal(word.nameLines.length, 1);
  assert.equal(word.nameLines[0].includes("…"), false);
  assert.equal(word.nameLines[0], "SUPERCALIFRAGILISTICEXPIALIDOCIOUSWALKINGSERVICECO");
  assert.ok(measure(word.nameLines[0], word.nameSize, "name").inkW <= word.fitLen);
});
