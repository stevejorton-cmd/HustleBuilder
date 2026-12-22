import test from "node:test";
import assert from "node:assert/strict";
import {mkdtemp, readFile, rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import path from "node:path";
import vm from "node:vm";
import {fileStore, setStore} from "../host/lib/store.mjs";
import {handleRequest} from "../host/lib/router.mjs";

const source = await readFile(new URL("../index.html", import.meta.url), "utf8");

function extractNamedFns(src, names) {
  const lines = src.split("\n");
  const extractFn = (name) => {
    const start = lines.findIndex((line) => new RegExp("^(async )?function " + name + "\\b").test(line));
    if (start < 0) return null;
    let depth = 0, begun = false;
    for (let i = start; i < lines.length; i++) {
      for (const ch of lines[i]) {
        if (ch === "{") { depth++; begun = true; }
        else if (ch === "}") { depth--; if (begun && depth === 0) return lines.slice(start, i + 1).join("\n"); }
      }
    }
    return null;
  };
  let code = "";
  for (const name of names) {
    const body = extractFn(name);
    assert.ok(body, name);
    code += body + "\n";
  }
  return new Function(code + "\nreturn { " + names.join(", ") + " };")();
}

const {flyerUrlForDraft, siteDraftsClean, siteOwnerOf, slugChoiceForBuild} = extractNamedFns(source, ["flyerUrlForDraft", "siteDraftsClean", "siteOwnerOf", "slugChoiceForBuild"]);

const owners = {"nathanael-animal-care": "nathcode", "becca-pet-care": "beccacode", "casey-lawn": "caseycode"};
const family = ["nathanael-animal-care", "becca-pet-care", "casey-lawn"];

test("a new kid's link box drops a sibling slug and stays editable", () => {
  const before = JSON.stringify(owners);
  const fresh = slugChoiceForBuild("nathanael-animal-care", "", "", "newcode", owners, "nathcode", "nathanael-animal-care", ["nathanael-animal-care"]);
  assert.deepEqual(fresh, {value: "", readOnly: false, clearSite: false, suggest: true, replaced: true});
  assert.equal(JSON.stringify(owners), before, "choosing a slug does not rewrite another kid's draft map");

  const typed = slugChoiceForBuild("becca-pet-care", "", "", "newcode", {"nathanael-animal-care": "nathcode"}, "nathcode", "nathanael-animal-care", ["nathanael-animal-care"]);
  assert.equal(typed.value, "becca-pet-care");
  assert.equal(typed.readOnly, false);
  assert.equal(typed.suggest, false);
  assert.equal(flyerUrlForDraft("https://hustlebuilder.org/nathanael-animal-care", "newcode", owners, "nathcode", "nathanael-animal-care"), "");
});

test("each published kid keeps their own slug when another kid's build is open", () => {
  const becca = slugChoiceForBuild("nathanael-animal-care", "becca-pet-care", "https://hustlebuilder.org/becca-pet-care", "beccacode", owners, "nathcode", "nathanael-animal-care", family);
  assert.deepEqual(becca, {value: "becca-pet-care", readOnly: true, clearSite: false, suggest: false, replaced: false});
  const nathanael = slugChoiceForBuild("becca-pet-care", "nathanael-animal-care", "https://hustlebuilder.org/nathanael-animal-care", "nathcode", owners, "nathcode", "nathanael-animal-care", family);
  assert.equal(nathanael.value, "nathanael-animal-care");
  assert.equal(nathanael.readOnly, true);
  const offline = slugChoiceForBuild("becca-pet-care", "nathanael-animal-care", "https://hustlebuilder.org/nathanael-animal-care", "nathcode", owners, "nathcode", "nathanael-animal-care", []);
  assert.equal(offline.value, "nathanael-animal-care");
  assert.equal(offline.readOnly, true, "this build's saved draft map keeps its own link without the server list");
  const casey = slugChoiceForBuild("", "", "", "newcode", owners, "nathcode", "nathanael-animal-care", family);
  assert.equal(casey.value, "");
  assert.equal(casey.readOnly, false);
  assert.equal(siteOwnerOf(owners, "nathanael-animal-care", "nathcode", "nathanael-animal-care"), "nathcode");
  assert.equal(siteOwnerOf(siteDraftsClean(owners), "casey-lawn", "", "nathanael-animal-care"), "caseycode");
});

test("a draft that copied a sibling address cannot claim that live page", () => {
  const poisoned = slugChoiceForBuild("nathanael-animal-care", "nathanael-animal-care", "https://hustlebuilder.org/nathanael-animal-care", "newcode", owners, "nathcode", "nathanael-animal-care", family);
  assert.equal(poisoned.value, "");
  assert.equal(poisoned.readOnly, false);
  assert.equal(poisoned.clearSite, true);
  assert.equal(poisoned.replaced, true);
});

test("suggestSlug offers this kid's free address and will not copy a sibling", async () => {
  const start = source.indexOf("async function suggestSlug(){");
  const end = source.indexOf("function showPublished(", start);
  const el = {value: "", readOnly: false};
  const seen = [];
  const context = vm.createContext({
    S: {first: "Becca", bizName: "Becca Pet Care"},
    $: (id) => id === "#pubSlug" ? el : null,
    siteDraftsLoad: () => ({"nathanael-animal-care": "nathcode"}),
    currentDraftCode: () => "beccacode",
    legacySiteDraft: () => "nathcode",
    pubSession: () => ({slug: "nathanael-animal-care"}),
    siteOwnerOf: (map, slug) => map[String(slug || "").trim().toLowerCase()] || "",
    slugStatus() {},
    linkCheckAllowed: () => true,
    pubApi: async (path) => {
      const name = new URL("http://sites.test" + path).searchParams.get("name");
      seen.push(name);
      return {available: name === "becca-pet-care", message: name === "becca-pet-care" ? "That link is free." : "That link is taken."};
    }
  });
  vm.runInContext(source.slice(start, end), context);
  await context.suggestSlug();
  assert.equal(el.value, "becca-pet-care");
  assert.equal(seen.includes("nathanael-animal-care"), false);
  assert.equal(seen[0], "becca-pet-care");

  el.value = "becca-pet-care";
  context.S = {first: "Nathanael", bizName: "Nathanael Animal Care"};
  await context.suggestSlug();
  assert.equal(el.value, "becca-pet-care", "a link the parent already typed is not replaced");

  el.value = "";
  await context.suggestSlug();
  assert.notEqual(el.value, "nathanael-animal-care");
  assert.equal(seen.includes("nathanael-animal-care"), false);
});

test("starting a new page clears the link box before it asks the server who is signed in", () => {
  const lines = source.split("\n");
  const start = lines.findIndex((line) => line.startsWith("async function startNewPage("));
  let depth = 0, begun = false, body = "";
  for (let i = start; i < lines.length; i++) {
    body += lines[i] + "\n";
    for (const ch of lines[i]) {
      if (ch === "{") { depth++; begun = true; }
      else if (ch === "}") { depth--; if (begun && depth === 0) i = lines.length; }
    }
  }
  assert.ok(body.indexOf('slugEl.value=""') < body.indexOf("initPublish()"));
  assert.ok(body.indexOf("paintCurrentBuild()") < body.indexOf("initPublish()"));
});

let dir;
test.before(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "hb-second-kid-"));
  setStore(fileStore(dir));
  process.env.PUBLISH_TEST_MODE = "1";
  process.env.PAYWALL_MODE = "test";
  process.env.ADMIN_SECRET = "test-admin-secret";
  process.env.PUBLIC_ORIGIN = "http://sites.test";
});
test.after(async () => {
  await rm(dir, {recursive: true, force: true});
});

function call(method, pathname, {body, token} = {}) {
  return handleRequest({
    method,
    path: pathname,
    headers: {origin: "http://sites.test", authorization: token ? "Bearer " + token : ""},
    body: body ? JSON.stringify(body) : "",
    origin: "http://sites.test",
    query: new URL("http://sites.test" + pathname).searchParams
  });
}
async function json(res) { return {status: res.status, body: JSON.parse(res.body || "{}")}; }
function page(name) {
  return `<!DOCTYPE html><html><head><title>${name}</title></head><body><!-- hb-public --><h1>${name}</h1><p>Kid-owned. Parent-backed.</p></body></html>`;
}

test("two or more kids each keep their own live address when one is edited", async () => {
  const email = "two-kids@example.test";
  const start = await json(await call("POST", "/api/auth/start", {body: {email}}));
  const session = await json(await call("POST", "/api/auth/verify", {body: {email, code: start.body.devCode}}));
  const token = session.body.token;
  await call("POST", "/api/consent", {token, body: {consent: true}});

  const first = await json(await call("POST", "/api/publish", {token, body: {slug: "nathanael-animal-care", html: page("Nathanael Animal Care"), draftCode: "nathcode"}}));
  assert.equal(first.status, 200, JSON.stringify(first.body));
  assert.equal(first.body.slug, "nathanael-animal-care");
  const nathanaelFile = await readFile(path.join(dir, "pages", "nathanael-animal-care.html"), "utf8");
  assert.match(nathanaelFile, /Nathanael Animal Care/);

  const free = await json(await call("GET", "/api/slug?name=becca-pet-care"));
  assert.equal(free.status, 200);
  assert.equal(free.body.available, true);
  assert.match(free.body.message, /free/i);

  const second = await json(await call("POST", "/api/publish", {token, body: {slug: "becca-pet-care", html: page("Becca Pet Care"), draftCode: "beccacode"}}));
  assert.equal(second.status, 200, JSON.stringify(second.body));
  assert.equal(second.body.added, true);
  assert.equal(second.body.slug, "becca-pet-care");
  assert.equal(await readFile(path.join(dir, "pages", "nathanael-animal-care.html"), "utf8"), nathanaelFile);

  const third = await json(await call("POST", "/api/publish", {token, body: {slug: "casey-lawn", html: page("Casey Lawn"), draftCode: "caseycode"}}));
  assert.equal(third.status, 200, JSON.stringify(third.body));
  assert.deepEqual(third.body.slugs, ["nathanael-animal-care", "becca-pet-care", "casey-lawn"]);

  const edited = await json(await call("POST", "/api/publish", {token, body: {slug: "becca-pet-care", html: page("Becca Pet Care Updated"), draftCode: "beccacode"}}));
  assert.equal(edited.body.updated, true);
  assert.equal(edited.body.added, false);
  assert.equal(await readFile(path.join(dir, "pages", "nathanael-animal-care.html"), "utf8"), nathanaelFile);
  assert.match(await readFile(path.join(dir, "pages", "becca-pet-care.html"), "utf8"), /Becca Pet Care Updated/);
  assert.match(await readFile(path.join(dir, "pages", "casey-lawn.html"), "utf8"), /Casey Lawn/);
  assert.doesNotMatch(await readFile(path.join(dir, "pages", "casey-lawn.html"), "utf8"), /Nathanael|Becca/);

  const moved = await json(await call("POST", "/api/slug", {token, body: {slug: "becca-pets", from: "becca-pet-care"}}));
  assert.equal(moved.status, 200, JSON.stringify(moved.body));
  assert.equal(moved.body.slug, "becca-pets");
  const me = await json(await call("GET", "/api/me", {token}));
  assert.equal(me.body.slug, "nathanael-animal-care");
  assert.deepEqual(me.body.slugs, ["nathanael-animal-care", "becca-pets", "casey-lawn"]);
  assert.equal(await readFile(path.join(dir, "pages", "nathanael-animal-care.html"), "utf8"), nathanaelFile);
  const live = await call("GET", "/api/site/nathanael-animal-care");
  assert.equal(live.status, 200);
  assert.match(live.body, /Nathanael Animal Care/);
  assert.doesNotMatch(live.body, /Becca/);
});
