import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as gen from "../host/lib/site-gen.mjs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const block = html.slice(html.indexOf("/* preview-private:start"), html.indexOf("/* preview-private:end */"));
const { previewStandIns, heroFirstPx } = new Function("esc", "cleanPrice", "priceNum", "fmtPrice", "schedSummary", "inboxValid", block + "\nreturn {previewStandIns,heroFirstPx};")(
  gen.esc, gen.cleanPrice, gen.priceNum, gen.fmtPrice, gen.schedSummary, gen.inboxValid);

const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
const JPG = "data:image/jpeg;base64,/9j/SECRETPHOTOBYTES0123456789==";
const week = (on) => [0, 1, 2, 3, 4, 5, 6].map((i) => ({ on: on.includes(i), from: i % 6 ? "15:45" : "08:15", to: "19:15" }));
const nasty = `Zoë <img src=x onerror=alert(1)> & "Q" 'S' $& $1 \u2028 </script><script>x`;
const base = {
  type: "snow", look: "night", theme: "hustle", sky: "dusk", art: "cine-dusk", font: "", pets: [], palette: "mower", snowTrigger: "2",
  first: "Zephyrine", town: "Elkhornville", biz: "Zephyrine's Snow Patrol", tagline: "Zippy tag", about: "I am saving for a zither.",
  parentName: "Jordanna", phone: "402-555-7342", phoneDigits: "4025557342", showPhone: true, email: "jordanna@example.com",
  parent2: "Quillon", phone2Digits: "4025559917", email2: "quillon@example.com", venmo: "zeph-fam", promise: "Zero mess.", hours: "Zilch on Sundays.",
  seasonOn: true, seasonPrice: "7341", days: [], sched: week([2, 4]), inboxUrl: "", inboxKey: "zkey", publicUrl: "",
  services: [{ n: "Zamboni the walk", p: "17.5", d: "Zap the ice" }, { n: "Free look", p: "ask Zed" }, { n: "Yard cleanup deluxe", p: "$1,234" }],
  proof: [{ a: PNG, b: JPG, cap: "Zed's drive" }], reviews: [{ n: "Zora", q: "Zesty work", stars: 4 }], publish: null
};
const cases = {
  everything: {},
  neighbor: { theme: "neighbor", palette: "forest" },
  "hostile text": Object.fromEntries(["first", "town", "biz", "tagline", "about", "parentName", "promise", "hours"].map((k) => [k, nasty])),
  "hostile jobs": { services: [{ n: nasty, p: "<b>5</b>", d: nasty }, { n: "$9000001", p: "9000001" }], reviews: [{ n: nasty.slice(0, 30), q: nasty }], proof: [{ a: PNG, b: PNG, cap: nasty }] },
  "private-use characters": { biz: "\uE000\uE001 Crew \uF8FF", first: "\uE005", services: [{ n: "\uE002", p: "5" }] },
  "very long": { biz: "Supercalifragilisticexpialidocious Neighborhood Snow and Yard Company of Elkhorn Nebraska", first: "M".repeat(60), town: "T".repeat(90), hours: "h".repeat(200), about: "a ".repeat(400) },
  emoji: { biz: "❄️ Snow 🧤 Squad", first: "🧤" },
  "almost empty": { venmo: "", promise: "", hours: "", parentName: "", proof: [], reviews: [], seasonOn: false, services: [], sched: week([]), town: "" },
  "lawn, one price": { type: "lawn", services: [{ n: "Mow", p: "25" }] },
  "pets on a live link": { type: "pet", pets: ["cat", "bird"], publicUrl: "https://hustlebuilder.org/zephyrine" },
  "own site": { type: "pet", pets: [], publicUrl: "https://zephyrine.example/home?a=1&b=2" },
  "sheet inbox": { type: "prep", inboxUrl: "https://script.google.com/macros/s/ZEPHsecretID/exec", inboxKey: "zkey" },
  "at sign venmo": { venmo: "@Zeph Fam&x=1" },
  "zero and negative prices": { services: [{ n: "A", p: "0" }, { n: "B", p: "-4" }, { n: "C", p: "12.345" }], seasonPrice: "0" }
};
const render = (cfg) => gen.renderSiteHtml(gen.sanitizeSiteCfg(cfg, { forcedPublish: null }));

for (const [name, change] of Object.entries(cases)) {
  test("the private preview is identical to the real page: " + name, () => {
    const cfg = { ...base, ...change };
    const page = previewStandIns(cfg);
    // What the server sees goes through JSON, exactly as in the browser.
    const drawn = page.fill(render(JSON.parse(JSON.stringify(page.send))));
    const real = render(JSON.parse(JSON.stringify(cfg)));
    assert.equal(drawn, real);
  });
}
test("nothing typed, scheduled or uploaded is in the preview request", () => {
  const sent = JSON.stringify(previewStandIns(base).send).toLowerCase();
  for (const secret of ["zephyr", "elkhorn", "snow patrol", "zippy", "zither", "jordanna", "402", "7342", "quillon", "zeph-fam", "zero mess", "zilch", "7341", "zamboni", "zap", "17.5", "ask zed", "deluxe", "1234", "secretphoto", "ivborw", "zed", "zora", "zesty", "zkey", "15:45", "08:15"]) assert.ok(!sent.includes(secret), secret);
});
test("changing only words does not change the request", () => {
  const shape = (change) => JSON.stringify(previewStandIns({ ...base, ...change }).send);
  assert.ok(shape().length < 6000);
  assert.equal(shape(), shape({ first: "Bo", biz: "Bo Co", town: "Ord", sched: week([1]), services: base.services.map((x, i) => i === 1 ? x : { ...x, p: "3" }) }));
  assert.notEqual(shape(), shape({ services: base.services.slice(0, 2) }));
});
test("the headline starts at the size the server would choose", () => {
  for (const name of ["Bo", "Maya's Snow", "Supercalifragilisticexpialidocious", "", "❄️", "Zoë’s Mowing"]) assert.equal(heroFirstPx(name), gen.heroFitPx(name, 346), name);
});
