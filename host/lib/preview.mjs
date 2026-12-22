import { heroFitBoot } from "./hero.mjs";
import { cleanVenmo, venmoNote, venmoPayUrl } from "./venmo.mjs";

function escAttr(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

// Inject at serve time so existing sites gain the same private parent channel
// without a republish. Navigate out of the public page sandbox into our form;
// no parent address or new fetch permission is exposed to the published page.
export function withParentInquiry(html,slug) {
  const out=String(html||'');
  if(!/^[a-z0-9][a-z0-9-]{1,40}$/.test(String(slug||''))||out.includes('id="hb-parent-inquiry"'))return out;
  const block='<aside id="hb-parent-inquiry" style="font:15.5px/1.5 inherit;margin:0 0 20px;padding:18px 20px;background:var(--card,transparent);color:var(--bone,inherit);border:1px solid var(--line,currentColor);border-radius:18px;box-shadow:0 8px 22px -12px rgba(0,0,0,.22)"><b style="display:block;font-size:17px;margin-bottom:5px">A question before booking?</b><p style="margin:0 0 12px;color:var(--mute,inherit)">Ask the parent about the work, supplies, price, or timing. Asking a question does not book a job.</p><a href="/api/inquiry/'+escAttr(slug)+'" target="_top" style="display:inline-flex;align-items:center;min-height:44px;padding:10px 18px;border-radius:12px;border:1.5px solid var(--accent,currentColor);color:var(--bone,inherit);font-weight:700;text-decoration:none">Ask the parent</a></aside>';
  // The question box sits after the form, never between the button and the form.
  if(out.includes('<!--hb-ask-->'))return out.replace('<!--hb-ask-->',()=>block);
  const book=out.search(/<section\b[^>]*id=["']book["']/i),end=book<0?-1:out.indexOf('</section>',book);
  if(end>0)return out.slice(0,end)+block+out.slice(end);
  return /<\/body>/i.test(out)?out.replace(/<\/body>/i,()=>block+'</body>'):out+block;
}

export function decoratePage(html, { title, description, image, url, indexable }) {
  let out = String(html || "");
  out = out.replace(/<meta[^>]*name=["'](?:description|robots|twitter:[^"']+)["'][^>]*>/gi, "");
  out = out.replace(/<meta[^>]*property=["']og:[^"']+["'][^>]*>/gi, "");
  const robots = indexable ? "index,follow" : "noindex,nofollow";
  const tags = [
    `<meta name="description" content="${escAttr(description)}">`,
    `<meta name="robots" content="${robots}">`,
    `<meta property="og:type" content="website">`,
    `<meta property="og:title" content="${escAttr(title)}">`,
    `<meta property="og:description" content="${escAttr(description)}">`,
    `<meta property="og:url" content="${escAttr(url)}">`,
    image ? `<meta property="og:image" content="${escAttr(image)}">` : "",
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${escAttr(title)}">`,
    `<meta name="twitter:description" content="${escAttr(description)}">`,
    image ? `<meta name="twitter:image" content="${escAttr(image)}">` : ""
  ].filter(Boolean).join("");
  // Function replacers: a title like "Lawns from $$" or one holding "$&"
  // must land as typed, not be read as a replace() pattern.
  if (out.includes("</head>")) out = out.replace("</head>", () => tags + "</head>");
  else out = tags + out;
  if (url && !out.includes("Report this page")) {
    const slug = String(url).split("/").filter(Boolean).pop();
    if (slug && /^[a-z0-9][a-z0-9-]{1,40}$/.test(slug)) {
      const link = `<p style="font:15px/1.4 system-ui,sans-serif;margin:2rem"><a href="/api/report/${escAttr(slug)}">Report this page</a></p>`;
      out = out.includes("</body>") ? out.replace("</body>", () => link + "</body>") : out + link;
    }
  }
  return out;
}

// Reviews a parent chose to show. They are added as the page is served, so the
// parent can show or hide one without publishing again, on any page.
export function withShownReviews(html, reviews) {
  const list = (Array.isArray(reviews) ? reviews : []).filter((r) => r && r.status === "shown" && r.name && r.text).slice(-12);
  const out = String(html || "");
  if (!list.length || out.includes("<!--hb-shown-reviews-->")) return out;
  const star = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l3 7 7 .6-5.3 4.7 1.6 7.2L12 17.8 5.7 21.5l1.6-7.2L2 9.6 9 9z"/></svg>';
  const cards = "<!--hb-shown-reviews-->" + list.map((r) => {
    const stars = Math.max(1, Math.min(5, Math.round(Number(r.stars) || 5)));
    return `<div class="rev"><div class="stars" role="img" aria-label="${stars} out of 5 stars">${star.repeat(stars)}</div><q>${escAttr(r.text)}</q><div class="rwho">${escAttr(r.name)}</div></div>`;
  }).join("");
  if (/<div class="revs">/.test(out)) return out.replace(/<div class="revs">/, (tag) => tag + cards);
  const section = `<section id="reviews"><h2>What neighbors say</h2><div class="revs">${cards}</div></section>`;
  for (const id of ["standard", "promise", "book"]) {
    const at = out.search(new RegExp(`<section\\b[^>]*id=["']${id}["']`, "i"));
    if (at < 0) continue;
    // On older pages the form comes last, so reviews go just above it.
    if (id !== "book" && out.search(/<section\b[^>]*id=["']book["']/i) > at) continue;
    return out.slice(0, at) + section + out.slice(at);
  }
  return out.includes("</body>") ? out.replace("</body>", () => section + "</body>") : out + section;
}

function firstPricedService(html) {
  const re = /"n"\s*:\s*"([^"]+)"\s*,\s*"p"\s*:\s*"([^"]*)"/g;
  let match;
  while ((match = re.exec(String(html || "")))) {
    const pm = String(match[2] || "").match(/\d+(?:\.\d{1,2})?/);
    const price = pm ? pm[0] : "";
    if (price && Number(price) > 0) return { name: match[1], price };
  }
  return { name: "", price: "" };
}

// Already published pages keep whatever pay line they were saved with.
// The family's Venmo name lives on the account, so the live page grows a
// Pay with Venmo link from that name. The amount is the job the neighbor
// has picked. The note is the kid's first name and the job, never an
// address, email, or phone.
export function familyVenmo(html, username, kid) {
  const user = cleanVenmo(username);
  let out = String(html || "");
  if (!user || out.includes('id="hb-venmo"')) return out;
  const fromPage = String(html || "").match(/"first"\s*:\s*"([^"\\]{1,40})"/);
  const who = String(kid || (fromPage && fromPage[1]) || "").trim().split(/\s+/)[0].replace(/[^A-Za-z'.-]/g, "").slice(0, 40);
  const job = firstPricedService(out);
  const href = venmoPayUrl(user, { amount: job.price, note: venmoNote({ kid: who, service: job.name }) });
  const safeHref = escAttr(href);
  if (/id=["']venmoPay["']/i.test(out)) {
    out = out.replace(/(<a\b[^>]*id=["']venmoPay["'][^>]*)(>)/i, (full, open, end) => {
      const next = /href\s*=/.test(open) ? open.replace(/href\s*=\s*["'][^"']*["']/, `href="${safeHref}"`) : open + ` href="${safeHref}"`;
      return next + end;
    });
  } else {
    const link = `<a class="venmo" id="venmoPay" href="${safeHref}" target="_blank" rel="noopener">Pay with Venmo</a>`;
    if (/id=["']book["']/i.test(out)) out = out.replace(/(<section\b[^>]*id=["']book["'][^>]*>)/i, (tag) => tag + link);
    else if (out.includes("</body>")) out = out.replace("</body>", () => link + "</body>");
    else out += link;
  }
  const boot = `<script id="hb-venmo">(function(){var user=${JSON.stringify(user)};var kid=${JSON.stringify(who)};function price(){var sel=document.getElementById("svc");var name=sel?sel.value:"";var list=(window.__C&&window.__C.services)||[];var p="";for(var i=0;i<list.length;i++){if(list[i]&&list[i].n===name){var m=String(list[i].p||"").match(/\\d+(?:\\.\\d{1,2})?/);p=m?m[0]:"";}}return p;}function href(){var parts=["txn=pay"];var raw=price();var num=Number(raw);if(raw&&isFinite(num)&&num>0&&num<=999)parts.push("amount="+encodeURIComponent(String(Math.round(num*100)/100)));var sel=document.getElementById("svc");var job=sel&&sel.value?sel.value:"";var note=[kid?kid+":":"",job].filter(Boolean).join(" ").replace(/\\s+/g," ").trim().slice(0,120);if(note)parts.push("note="+encodeURIComponent(note));return "https://venmo.com/"+encodeURIComponent(user)+"?"+parts.join("&");}function paint(){var a=document.getElementById("venmoPay");if(!a)return;a.href=href();}var sel=document.getElementById("svc");if(sel)sel.addEventListener("change",paint);paint();})();</script>`;
  return out.includes("</body>") ? out.replace("</body>", () => boot + "</body>") : out + boot;
}

function contactChar(code) {
  if (!Number.isInteger(code) || code < 0 || code > 0x10ffff) return null;
  if (code === 9 || code === 32 || code === 0xa0) return " ";
  const ch = String.fromCodePoint(code);
  return /[A-Za-z0-9@._%+\-()]/.test(ch) ? ch : null;
}

// Turn HTML entities and JavaScript hex or unicode escapes back into the
// characters they hide, but only the ones an email or phone can contain.
// A quote, slash, or newline stays escaped so a script is not rewritten.
export function decodeContactObfuscation(text) {
  let out = String(text || "");
  for (let pass = 0; pass < 3; pass++) {
    const next = out
      .replace(/&amp;/gi, "&")
      .replace(/&commat;/gi, "@")
      .replace(/&period;/gi, ".")
      .replace(/&#x([0-9a-f]{1,6});?/gi, (match, hex) => contactChar(parseInt(hex, 16)) ?? match)
      .replace(/&#(\d{1,7});?/g, (match, dec) => contactChar(parseInt(dec, 10)) ?? match)
      .replace(/\\u\{([0-9a-f]{1,6})\}/gi, (match, hex) => contactChar(parseInt(hex, 16)) ?? match)
      .replace(/\\u([0-9a-f]{4})/gi, (match, hex) => contactChar(parseInt(hex, 16)) ?? match)
      .replace(/\\x([0-9a-f]{2})/gi, (match, hex) => contactChar(parseInt(hex, 16)) ?? match);
    if (next === out) break;
    out = next;
  }
  return out;
}

const PHONE_SOURCE = "(?:\\+\\d{1,3}[\\s.-]*)?(?:\\(\\d{3}\\)|\\d{3})[\\s.-]*\\d{3}[\\s.-]*\\d{4}|\\b\\d{3}[-.\\s]\\d{4}\\b|\\+\\d{1,3}(?:[\\s.-]*\\d){6,14}";

export function stripParentContact(html) {
  let out = decodeContactObfuscation(String(html || ""));
  out = hidePhone(out, "");
  // The phone pattern below also matches "+3600000" (one hour in ms), which
  // left neighbors' Add to Google Calendar events zero minutes long. Write the
  // hour in a form it cannot match, and repair pages already stored without it.
  out = out.replace(/var en=new Date\(st\.getTime\(\)(?:\+3600000)?\);/g, "var en=new Date(st.getTime()+36e5);");
  out = out.replace(/<script\b[\s\S]*?<\/script\s*>/gi, (script) => script.replace(new RegExp(PHONE_SOURCE, "g"), ""));
  out = out.replace(/window\.location\.href="mailto:"\+C\.email\+[\s\S]*?;/g, 'var sh=document.getElementById("sendHost");if(C.publish&&C.publish.book&&sh){sh.click();return;}var bk=document.getElementById("book");if(bk)bk.scrollIntoView({block:"start"});');
  out = out.replace(/href\s*=\s*(["'])mailto:(?!bookings@hustlebuilder\.org|support@hustlebuilder\.org)[^"']*\1/gi, 'href="#book"');
  out = out.replace(/"(email|email2|phone|phone2|phoneDigits|phone2Digits)"\s*:\s*"(?:\\.|[^"\\])*"/g, '"$1":""');
  out = out.replace(/[A-Z0-9._%+-]+@(?!hustlebuilder\.org\b)[A-Z0-9.-]+\.[A-Z]{2,}/gi, "");
  if (!out.includes("report-link-contrast")) {
    const css = `<style id="report-link-contrast">a[href^="/api/report"],footer a{color:var(--bone,CanvasText);font-weight:800;text-decoration:underline;text-underline-offset:3px;font-size:16px}</style>`;
    out = out.includes("</head>") ? out.replace("</head>", () => css + "</head>") : css + out;
  }
  if (!/href=["']\/privacy["']/.test(out)) {
    const links = `<p class="small"><a href="/privacy">Privacy</a> · <a href="/security">Security</a> · <a href="/retention">Retention</a> · <a href="/terms">Terms</a></p>`;
    if (out.includes("</footer>")) out = out.replace("</footer>", () => links + "</footer>");
    else if (out.includes("</body>")) out = out.replace("</body>", () => links + "</body>");
  }
  out = out.replace(
    "copyBook.onclick=function(){copyPlain(bookPlain(),copyBook);}",
    "copyBook.onclick=function(){if(!build(false))return; copyPlain(bookPlain(),copyBook);}"
  );
  if (out.includes('value="Something else"') && !out.includes("What job do you need?")) {
    const boot = `<script id="hb-other-note">(function(){var s=document.getElementById("svc"),n=document.getElementById("note");if(!s||!n)return;function sync(){if(s.value==="Something else")n.placeholder="What job do you need?";}s.addEventListener("change",sync);sync();})();</script>`;
    out = out.includes("</body>") ? out.replace("</body>", () => boot + "</body>") : out + boot;
  }
  out = kidOwned(out);
  // Pages saved before the width measurement still carry the older fitter,
  // which sized the hero from the longest letter count. Add the width pass
  // unless this HTML already measures every word.
  if (out.includes('class="hero') && !out.includes("function widest(size)")) {
    const boot = heroFitBoot();
    out = out.includes("</body>") ? out.replace("</body>", () => boot + "</body>") : out + boot;
  }
  return out;
}

// "student-owned" and "student owned" become "kid-owned". Capitalization
// follows the original word, and a phrase that starts a line is "Kid-owned".
export function kidOwned(html) {
  return String(html || "").replace(/student([ -])owned/gi, (full, _sep, offset, whole) => {
    const student = full.slice(0, 7);
    const owned = full.slice(full.length - 5);
    const prev = offset === 0 ? "\n" : whole[offset - 1];
    const lineStart = prev === "\n" || prev === "\r";
    const kid = student === "STUDENT" ? "KID" : (lineStart || student[0] === "S" ? "Kid" : "kid");
    const own = owned === "OWNED" ? "OWNED" : (owned[0] === "O" ? "Owned" : "owned");
    return kid + "-" + own;
  });
}

export function hidePhone(html,phone) {
  // Preserve scripts, CSS and image data byte-for-byte. Phone-shaped digit
  // sequences can appear inside embedded photos and must not be rewritten.
  const pattern=new RegExp(PHONE_SOURCE, "g");
  const raw=String(phone||'').trim();
  return String(html||'').replace(/<script\b[\s\S]*?<\/script\s*>|<style\b[\s\S]*?<\/style\s*>|<[^>]*>|[^<]+/gi,part=>{
    if(/^<(?:script|style)\b/i.test(part))return part;
    if(part.startsWith('<'))return part.replace(/href\s*=\s*(["'])\s*(?:tel|sms):[\s\S]*?\1/gi,'href="#book"');
    if(raw)part=part.split(raw).join('');
    return part.replace(pattern,'');
  });
}

// Apply current platform branding on read, including pages published before the
// slash logo launched. Do not rewrite the saved business content or custom icons.
export function withSiteFavicon(html) {
  const out = String(html || "");
  if (/<link\b[^>]*\brel\s*=\s*["'](?:shortcut\s+)?icon["']/i.test(out)) return out;
  const tag = '<link rel="icon" href="/favicon.svg?v=hustle-pill-1" type="image/svg+xml" sizes="any">';
  return /<\/head\s*>/i.test(out) ? out.replace(/<\/head\s*>/i, () => tag + "</head>") : tag + out;
}
