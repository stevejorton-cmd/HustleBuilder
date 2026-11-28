import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFile } from "node:fs/promises";
import { petHeroPick } from "../host/lib/hero.mjs";
import { calendarTitle } from "../host/lib/calendar.mjs";
import { extractBuilderParts, demoCfg } from "./site-fixture.mjs";

const source = await readFile(new URL("../index.html", import.meta.url), "utf8");
const { genSite } = extractBuilderParts(source);

function clientPick() {
  const start = source.indexOf("function petHeroPick(pets){");
  const end = source.indexOf("function petHero(publicUrl, pets){", start);
  const context = vm.createContext({});
  vm.runInContext(source.slice(start, end), context);
  return context.petHeroPick;
}

const pick = clientPick();

test("the page and the server choose the same hero for each pet mix", () => {
  const mixes = [[], ["dog"], ["cat"], ["dog", "cat"], ["cat", "dog"], ["fish"], ["bird"], ["small"], ["dog", "cat", "bird"], ["bird", "fish"], ["cat", "fish", "bird", "small"]];
  for (const pets of mixes) assert.deepEqual(JSON.parse(JSON.stringify(pick(pets))), petHeroPick(pets), JSON.stringify(pets));
});

test("a cat-only page uses the cat hero and a dog-and-cat page shows both", () => {
  const cat = genSite(demoCfg({ type: "pet", pets: ["cat"], first: "Becca", biz: "Becca's Pet Care" }));
  assert.match(cat, /assets\/pets\/pet-hero-cat\.webp/);
  assert.equal(cat.includes("pet-hero-both.webp"), false);
  assert.equal(cat.includes("assets/refresh/pet.webp"), false);
  const both = genSite(demoCfg({ type: "pet", pets: ["dog", "cat"], first: "Becca", biz: "Becca's Pet Care" }));
  assert.match(both, /assets\/pets\/pet-hero-both\.webp/);
  const dog = genSite(demoCfg({ type: "pet", pets: ["dog"], first: "Nathanael", biz: "Nathanael's Animal Care" }));
  assert.match(dog, /assets\/refresh\/pet\.webp/);
  const mix = genSite(demoCfg({ type: "pet", pets: ["bird", "small"], first: "Casey", biz: "Casey Pets" }));
  assert.match(mix, /class="scene pthero pthero-set"/);
  assert.match(mix, /pet-bird\.webp/);
  assert.match(mix, /pet-small\.webp/);
  assert.equal(mix.includes("assets/refresh/pet.webp"), false);
});

test("calendar names stay distinct and the unnamed feed keeps its old name", () => {
  assert.equal(calendarTitle("Becca", "Becca's Pet Care"), "Becca's Pet Care jobs");
  assert.equal(calendarTitle("Nathanael", "Nathanael's Animal Care"), "Nathanael's Animal Care jobs");
  assert.equal(calendarTitle("", ""), "Hustle Jobs");
});

test("the phone preview stays sandboxed and gear storage keys are unchanged", () => {
  assert.match(source, /sandbox="allow-scripts"/);
  assert.match(source, /const LS="hustle-builder-v3"/);
  assert.match(source, /const BUILDS_KEY="hb-builds"/);
});
