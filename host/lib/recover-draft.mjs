// Reconstruct an editable builder draft from a published page snapshot
// (pages/<slug>.html + pages/<slug>.json) so older pages published before
// server-side builds were tracked can still be opened and edited from any device.

const RIGS_BY_HEX = {
  "#ff5b14": "ember",
  "#d94b3d": "mower",
  "#cf4335": "mower",
  "#245b45": "forest",
  "#f5b800": "gold",
  "#3e8bff": "cobalt",
  "#ff3b30": "crimson",
  "#f0568a": "rose",
  "#a78bfa": "violet",
  "#14b8a6": "teal",
  "#a3e635": "lime",
};

const VALID_TYPES = new Set(["lawn", "snow", "both", "prep", "pet", "wash", "help", "tutor", "sit", "odd", "other"]);
const VALID_PETS = new Set(["dog", "cat", "fish", "bird", "small"]);
const DAY_THEMES = new Set(["neighbor", "clean", "paper", "friendly", "retro"]);

function unesc(str) {
  return String(str == null ? "" : str)
    .replace(/&nbsp;/gi, " ")
    .replace(/&rsquo;|&lsquo;|&#39;|&#x27;/gi, "'")
    .replace(/&rdquo;|&ldquo;|&quot;/gi, '"')
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#(\d+);/g, (_, n) => {
      const code = Number(n);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : "";
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => {
      const code = parseInt(h, 16);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : "";
    })
    .replace(/&amp;/gi, "&");
}

function stripTags(str) {
  return unesc(String(str || "").replace(/<[^>]*>/g, "")).replace(/\s+/g, " ").trim();
}

function parsePrice(val) {
  const raw = String(val == null ? "" : val).trim().replace(/^\$\s*/, "").replace(/,/g, "");
  return /^\d+(\.\d{1,2})?$/.test(raw) ? raw : "";
}

function defHours(i) {
  return i === 0 || i === 6 ? { from: "09:00", to: "17:00" } : { from: "15:30", to: "18:30" };
}

function parseConfigJson(html) {
  const m = String(html || "").match(/<script>\s*window\.__C\s*=\s*(\{[\s\S]*?\})\s*;\s*<\/script>/i);
  if (!m) return null;
  try {
    const parsed = JSON.parse(m[1]);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function inferType(html, cfg, meta) {
  if ((cfg && cfg.pet) || (Array.isArray(meta && meta.pets) && meta.pets.length) || /id="petsafe"/i.test(html)) {
    return "pet";
  }
  const line = String((meta && meta.card && meta.card.line) || "").toLowerCase();
  if (line.includes("lawn care and snow")) return "both";
  if (line.includes("snow")) return "snow";
  if (line.includes("yard cleanup") || line.includes("before the freeze") || line.includes("winter prep")) return "prep";
  if (line.includes("pet")) return "pet";
  if (line.includes("car wash")) return "wash";
  if (line.includes("tutor") || line.includes("reading")) return "tutor";
  if (line.includes("babysit") || line.includes("mother's helper") || line.includes("sitter")) return "sit";
  if (line.includes("helper")) return "help";
  if (line.includes("odd job")) return "odd";
  if (line.includes("lawn") || line.includes("mow")) return "lawn";

  const v5 = html.match(/\/assets\/v5\/(snow|lawn|both|prep|pet|wash|help|tutor|sit|odd|other)\.jpg/i);
  if (v5 && VALID_TYPES.has(v5[1].toLowerCase())) return v5[1].toLowerCase();
  const scene = html.match(/\/assets\/scenes\/(?:day|dusk)-(snow|lawn|both)\.jpg/i);
  if (scene && VALID_TYPES.has(scene[1].toLowerCase())) return scene[1].toLowerCase();
  if (/id="prepsafe"/i.test(html)) return "prep";
  if (/<b>\s*Snow plan:\s*<\/b>/i.test(html)) return "snow";
  return "lawn";
}

function inferPets(html, meta, type) {
  if (Array.isArray(meta && meta.pets) && meta.pets.length) {
    const clean = meta.pets.map((p) => String(p || "").toLowerCase()).filter((p) => VALID_PETS.has(p));
    if (clean.length) return [...new Set(clean)];
  }
  if (type !== "pet") return [];
  const sec = (html.match(/<section id="petsafe">([\s\S]*?)<\/section>/i) || [])[1] || "";
  const out = [];
  const lower = sec.toLowerCase();
  if (/alt="dog"|pet-dog|pet-hero\.webp|\/v5\/pet\.jpg/.test(lower)) out.push("dog");
  if (/alt="cat"|pet-cat|pet-hero-cat/.test(lower)) out.push("cat");
  if (/alt="fish"|pet-fish|pet-hero-fish/.test(lower)) out.push("fish");
  if (/alt="bird"|pet-bird|pet-hero-bird/.test(lower)) out.push("bird");
  if (/alt="small animal"|pet-small|pet-hero-small/.test(lower)) out.push("small");
  return out.length ? [...new Set(out)] : ["dog"];
}

export function reconstructDraftFromPage(pageHtml, meta, slug, origin, accountVenmo = "") {
  const html = String(pageHtml || "");
  const m = meta && typeof meta === "object" ? meta : {};
  const names = m.names && typeof m.names === "object" ? m.names : {};
  const card = m.card && typeof m.card === "object" ? m.card : {};
  const cfg = parseConfigJson(html) || {};

  const first = String(cfg.first || names.first || "").trim().slice(0, 40);
  const bizName = String(cfg.biz || names.biz || card.title || "").trim().slice(0, 80);

  let town = "";
  const serving = html.match(/Serving\s+([^<]+?)\s*<\/span>/i);
  if (serving) town = unesc(serving[1]).trim();
  if (!town) {
    const inLine = String(card.line || "").match(/\bin\s+([^.]+)\./i);
    if (inLine) town = inLine[1].trim();
  }
  if (!town) {
    const title = html.match(/<title>([\s\S]*?)<\/title>/i);
    if (title) {
      const parts = unesc(title[1]).split(/\s+-\s+/);
      if (parts.length >= 2) town = parts.slice(1).join(" - ").trim();
    }
  }
  town = town.slice(0, 60);

  const taglineMatch = html.match(/<p class="tag">([\s\S]*?)<\/p>/i);
  const tagline = taglineMatch ? stripTags(taglineMatch[1]).slice(0, 120) : "";

  const type = inferType(html, cfg, m);
  const pets = inferPets(html, m, type);

  let theme = String(cfg.theme || (html.match(/<html[^>]*data-theme="([^"]+)"/i) || [])[1] || m.theme || "hustle").trim().toLowerCase();
  if (theme === "energy") theme = "hustle";
  if (!theme) theme = "hustle";

  const accentRaw = String((html.match(/--accent\s*:\s*(#[0-9a-f]{6})/i) || [])[1] || card.accent || "").toLowerCase();
  const palette = RIGS_BY_HEX[accentRaw] || (theme === "neighbor" ? "forest" : "mower");
  const look = DAY_THEMES.has(theme) ? "day" : "night";
  const sky = look === "day" ? "sunny" : "dusk";
  const art = look === "day" ? "cine-day" : "cine-dusk";

  let services = [];
  if (Array.isArray(cfg.services) && cfg.services.length) {
    services = cfg.services
      .filter((s) => s && String(s.n || "").trim())
      .slice(0, 20)
      .map((s) => {
        const name = String(s.n || "").trim().slice(0, 60);
        const row = {
          n: name,
          s: name.slice(0, 24),
          p: parsePrice(s.p),
        };
        if (s.d) row.d = String(s.d).trim().slice(0, 200);
        return row;
      });
  } else {
    const ratesSec = (html.match(/<ul class="rates">([\s\S]*?)<\/ul>/i) || [])[1] || "";
    const liRe = /<li[^>]*data-svc="([^"]*)"[^>]*>([\s\S]*?)<\/li>/gi;
    let match;
    while ((match = liRe.exec(ratesSec)) && services.length < 20) {
      const n = unesc(match[1]).trim().slice(0, 60);
      const pMatch = match[2].match(/<span class="p">([\s\S]*?)<\/span>/i);
      const dMatch = match[2].match(/<small class="jd">([\s\S]*?)<\/small>/i);
      if (n) {
        const row = { n, s: n.slice(0, 24), p: parsePrice(pMatch ? stripTags(pMatch[1]) : "") };
        if (dMatch) row.d = stripTags(dMatch[1]).slice(0, 200);
        services.push(row);
      }
    }
  }

  const sched = Array.isArray(cfg.sched) && cfg.sched.length === 7
    ? cfg.sched.map((x, i) => {
      const fb = defHours(i);
      return {
        on: !!(x && x.on),
        from: x && /^\d{2}:\d{2}$/.test(String(x.from || "")) ? String(x.from) : fb.from,
        to: x && /^\d{2}:\d{2}$/.test(String(x.to || "")) ? String(x.to) : fb.to,
      };
    })
    : [0, 1, 2, 3, 4, 5, 6].map((i) => {
      const on = Array.isArray(cfg.days) && cfg.days.length === 7 ? !!cfg.days[i] : (i >= 1 && i <= 5);
      return { on, ...defHours(i) };
    });
  const days = sched.map((x) => !!x.on);

  const venmo = String(cfg.venmo || accountVenmo || "").trim().replace(/^@+/, "").slice(0, 30);

  let parentName = "";
  const contactMatch = html.match(/<section id="contact">[\s\S]*?<p class="small">([^<]+?)\s+helps run this business/i);
  if (contactMatch) {
    const candidate = unesc(contactMatch[1]).trim();
    if (candidate && !/^my parent$/i.test(candidate)) parentName = candidate.slice(0, 40);
  }

  const promiseMatch = html.match(/<section id="promise">[\s\S]*?<p class="promise">([\s\S]*?)<\/p>/i);
  const promise = promiseMatch
    ? stripTags(promiseMatch[1]).slice(0, 120)
    : "If something isn’t right, tell my parent or me within 2 days and I’ll fix it.";

  const aboutMatch = html.match(/<section id="about">[\s\S]*?<div class="about">[\s\S]*?<p>([\s\S]*?)<\/p>/i);
  const aboutCustom = aboutMatch ? stripTags(aboutMatch[1]).slice(0, 220) : "";

  let snowTrigger = "2";
  const snowMatch = html.match(/<b>\s*Snow plan:\s*<\/b>\s*I shovel (after any snow|when there is (\d+) inch)/i);
  if (snowMatch) {
    snowTrigger = snowMatch[2] ? String(parseInt(snowMatch[2], 10) || 2) : "any";
  }

  const reviews = [];
  const revSec = (html.match(/<section id="reviews">([\s\S]*?)<\/section>/i) || [])[1] || "";
  for (const chunk of revSec.split(/<div class="rev">/i).slice(1)) {
    if (reviews.length >= 5) break;
    const q = (chunk.match(/<q>([\s\S]*?)<\/q>/i) || [])[1];
    const n = (chunk.match(/<div class="rwho">([\s\S]*?)<\/div>/i) || [])[1];
    const stars = parseInt((chunk.match(/aria-label="(\d)\s+out of 5 stars"/i) || [])[1] || "5", 10);
    if (q && n) {
      reviews.push({
        q: stripTags(q).slice(0, 300),
        n: stripTags(n).slice(0, 40),
        r: Math.min(5, Math.max(1, Number.isFinite(stars) ? stars : 5)),
      });
    }
  }

  const proof = [];
  const workSec = (html.match(/<section id="work">([\s\S]*?)<\/section>/i) || [])[1] || "";
  const figRe = /<figure class="fig">([\s\S]*?)<\/figure>/gi;
  let fMatch;
  while ((fMatch = figRe.exec(workSec)) && proof.length < 6) {
    const chunk = fMatch[1];
    const a = (chunk.match(/<img[^>]*src="([^"]+)"[^>]*alt="After"/i) || [])[1];
    const b = (chunk.match(/<img[^>]*src="([^"]+)"[^>]*alt="Before"/i) || [])[1];
    const cap = (chunk.match(/<figcaption class="capt">([\s\S]*?)<\/figcaption>/i) || [])[1];
    if (a && b) {
      proof.push({ a: unesc(a), b: unesc(b), cap: cap ? stripTags(cap).slice(0, 120) : "" });
    }
  }

  const base = String(origin || "").replace(/\/$/, "");
  const siteUrl = slug ? (base ? base + "/" + slug : "/" + slug) : "";

  return {
    type,
    pets,
    first,
    town,
    bizName,
    tagline,
    aboutCustom,
    theme,
    palette,
    look,
    sky,
    art,
    services,
    svcEdited: true,
    days,
    sched,
    hours: "",
    snowTrigger,
    venmo,
    parentName,
    phone: m.phone ? String(m.phone).slice(0, 30) : "",
    showPhone: !!m.showPhone,
    promise,
    reviews,
    proof,
    siteUrl,
  };
}
