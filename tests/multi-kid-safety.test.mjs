import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../index.html", import.meta.url), "utf8");

function extractFn(name) {
  const lines = source.split("\n");
  const start = lines.findIndex((line) => new RegExp("^(async )?function " + name + "\\b").test(line));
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

test("the legacy draft pointer is written only for the primary page", () => {
  const context = vm.createContext({
    localStorage: {
      store: new Map([
        ["hb-draft", "beccacode"],
        ["hb-site-draft", "nathcode"],
        ["hb-site-drafts", JSON.stringify({ "nathanael-animal-care": "nathcode" })]
      ]),
      getItem(k) { return this.store.has(k) ? this.store.get(k) : null; },
      setItem(k, v) { this.store.set(k, String(v)); }
    },
    pubSession: () => ({ slug: "nathanael-animal-care" })
  });
  vm.runInContext(extractFn("siteDraftsClean") + extractFn("siteDraftsLoad") + extractFn("siteDraftsWith") + extractFn("legacyDraftForSlug") + extractFn("recordSiteDraft"), context);
  assert.equal(context.legacyDraftForSlug("becca-furry-friends", "nathanael-animal-care"), false);
  assert.equal(context.legacyDraftForSlug("nathanael-animal-care", "nathanael-animal-care"), true);
  assert.equal(context.legacyDraftForSlug("nathanael-animal-care", ""), true);
  context.recordSiteDraft("becca-furry-friends");
  assert.equal(context.localStorage.getItem("hb-site-draft"), "nathcode");
  const map = JSON.parse(context.localStorage.getItem("hb-site-drafts"));
  assert.equal(map["becca-furry-friends"], "beccacode");
  assert.equal(map["nathanael-animal-care"], "nathcode");
  context.localStorage.setItem("hb-draft", "nathcode");
  context.recordSiteDraft("nathanael-animal-care");
  assert.equal(context.localStorage.getItem("hb-site-draft"), "nathcode");
});

test("opening a kid loads that kid's job book instead of the shared mirror", () => {
  const data = new Map([
    ["hb-draft", "nat00001"],
    ["hustle-boss-v1", JSON.stringify({ jobs: [{ id: "becca-job", customer: "Becca Customer" }] })],
    ["hb-boss-nat00001", JSON.stringify({ jobs: [{ id: "nath-job", customer: "Nathanael Customer" }], costs: [], upcoming: [] })]
  ]);
  const context = vm.createContext({
    localStorage: {
      getItem: (k) => data.get(k) ?? null,
      setItem: (k, v) => data.set(k, String(v))
    },
    B: { jobs: [{ id: "becca-job", customer: "Becca Customer" }] },
    freshBoss: () => ({ jobs: [], costs: [], upcoming: [], missions: {}, mdone: {}, mweeks: {} }),
    currentDraftCode: () => "nat00001",
    draftWriteAllowed: () => true
  });
  vm.runInContext(extractFn("preferOpenKidBook") + "\npreferOpenKidBook();", context);
  assert.equal(context.B.jobs[0].id, "nath-job");
  assert.equal(context.B.jobs[0].customer, "Nathanael Customer");
  const kept = JSON.parse(data.get("hb-boss-nat00001"));
  assert.equal(kept.jobs[0].id, "nath-job");
  vm.runInContext(extractFn("bossKeyFor") + extractFn("stashBoss") + "\nstashBoss(currentDraftCode());", context);
  assert.equal(JSON.parse(data.get("hb-boss-nat00001")).jobs[0].customer, "Nathanael Customer");
  assert.equal(JSON.parse(data.get("hustle-boss-v1")).jobs[0].customer, "Becca Customer");
});

test("schedule and earnings bridges stay on the open kid", () => {
  const context = vm.createContext({
    S: { first: "Nathanael", bizName: "Nathanael's Animal Care", siteUrl: "https://hustlebuilder.org/nathanael-animal-care" },
    ownSlug() {
      const seg = String(this.S.siteUrl || "").split("/").filter(Boolean).pop() || "";
      return seg.trim().toLowerCase();
    }
  });
  context.ownSlug = context.ownSlug.bind(context);
  vm.runInContext(extractFn("bridgeForOpenKid"), context);
  const nath = { id: "b1", businessKey: "nathanael-animal-care", kid: "Nathanael", status: "confirmed" };
  const becca = { id: "b2", businessKey: "becca-furry-friends", kid: "Becca", status: "confirmed" };
  assert.equal(context.bridgeForOpenKid(nath), true);
  assert.equal(context.bridgeForOpenKid(becca), false);
  context.S.siteUrl = "";
  assert.equal(context.bridgeForOpenKid({ id: "b3", kid: "Nathanael", status: "done" }), true);
  assert.equal(context.bridgeForOpenKid({ id: "b4", kid: "Becca", businessKey: "becca-furry-friends", status: "done" }), false);
});
