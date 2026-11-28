import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const src = await readFile(new URL("../index.html", import.meta.url), "utf8");

function part(start, end) {
  const a = src.indexOf(start);
  const b = src.indexOf(end, a + start.length);
  assert.ok(a >= 0 && b > a, start);
  return src.slice(a, b);
}

const choice = vm.createContext({
  PET_CHOICE_KEYS: ["dog", "cat", "fish", "bird", "small"],
  PET_CHOICE_LABELS: { dog: "Dog", cat: "Cat", fish: "Fish", bird: "Bird", small: "Small animal" }
});
vm.runInContext(part("function applyPetToggle(current, kind){", "function petSelection(){"), choice);

test("pet choices toggle more than one animal and will not clear the last one", () => {
  const dog = { dog: true, cat: false, fish: false, bird: false, small: false };
  const added = choice.applyPetToggle(dog, "cat");
  assert.equal(added.changed, true);
  assert.deepEqual(JSON.parse(JSON.stringify(added.pets)), { dog: true, cat: true, fish: false, bird: false, small: false });
  const bothOffDog = choice.applyPetToggle(added.pets, "dog");
  assert.equal(bothOffDog.changed, true);
  assert.equal(bothOffDog.pets.dog, false);
  assert.equal(bothOffDog.pets.cat, true);
  const stuck = choice.applyPetToggle(bothOffDog.pets, "cat");
  assert.equal(stuck.changed, false);
  assert.equal(stuck.pets.cat, true);
  assert.match(stuck.note, /Keep at least one animal/);
  assert.match(stuck.note, /Cat/);
});

test("unknown animals are ignored and a stored false stays false", () => {
  const none = choice.applyPetToggle({ dog: false, cat: false, fish: false, bird: false, small: false }, "fish");
  assert.equal(none.changed, true);
  assert.equal(none.pets.fish, true);
  assert.equal(none.pets.dog, false);
  const junk = choice.applyPetToggle(none.pets, "hamster");
  assert.equal(junk.changed, false);
  assert.equal(junk.pets.fish, true);
  assert.equal(Object.hasOwn(junk.pets, "hamster"), false);
});

test("animal choice stays on the existing per-build draft fields", () => {
  assert.match(src, /const LS="hustle-builder-v3"/);
  assert.match(src, /const BUILDS_KEY="hb-builds"/);
  assert.match(src, /hb-local-drafts/);
  assert.match(src, /S\.pets=result\.pets;\n  S\.petsTouched=true;/);
  assert.equal(src.includes("hb-pets"), false);
  assert.equal(src.includes("hb-pet-choice"), false);
  assert.equal(src.includes("function petAnimal"), false);
  assert.match(src, /id="petGallery" role="group"/);
  assert.match(src, /Choose your pet pictures/);
  assert.match(src, /dog:"Dog",cat:"Cat",fish:"Fish",bird:"Bird"/);
  assert.match(src, /function renderPetChoices\(focusKind, focusGroup\)/);
  assert.match(src, /if\(typeof renderPetChoices==="function"\)renderPetChoices\(\);/);
  const fronts = src.match(/<details class="petfront"/g) || [];
  assert.equal(fronts.length, 2);
  assert.match(src, /id="prepFront"/);
  assert.equal(src.includes('id="sitFront"'), false);
  assert.equal(src.includes('id="washFront"'), false);
});
