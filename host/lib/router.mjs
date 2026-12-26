import { readFile } from "fs/promises";
import { AsyncLocalStorage } from "node:async_hooks";
import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from "crypto";
import { DEFAULT_TZ, addEventIcs, bookingInviteIcs, calendarTitle, eventTitle, feedLinks, gcalTemplate, inviteSummary, jobInstant, jobTitle, jobsForFeed, jobsToIcs, pruneJobs, publicText, validTz, wallIn } from "./calendar.mjs";
import { petHeroPick } from "./hero.mjs";
import { cleanVenmo, venmoNote, venmoPayUrl } from "./venmo.mjs";
import { cardPng, iconPng } from "./card.mjs";
import { checkPage, checkSlug, pageOk, wordHits } from "./moderate.mjs";
import { decoratePage, familyVenmo, hidePhone, decodeContactObfuscation, stripParentContact, withShownReviews, withSiteFavicon, withParentInquiry } from "./preview.mjs";
import { store, transaction } from "./store.mjs";
import {queueMail,flushMail,withMailBatch} from "./mail.mjs";
import {mailRetriesOpen} from "./mail-schedule.mjs";
import {bookingExpiry} from "./retention.mjs";
import QRCode from "qrcode/lib/server.js";
import {taylorDemoHtml} from "./demo.mjs";
import {recurrenceHint,recurrencePlan} from "./recurrence.mjs";
import {agreedPrice,quoteAccepted,quoteStatus,parseQuote,parseMessage,operationId,quoteMarkup,threadMarkup,money} from "./neighbor.mjs";
import {getGear,updateGearPreferences,recordGearCompletion,renameGearBusiness,deleteGearAccount,syncGearBusiness} from "./gear.mjs";
import {coachingBucket,buildTrialCoachingMail} from "./trial-coaching.mjs";
import {reconstructDraftFromPage} from "./recover-draft.mjs";
import {renderSiteHtml,sanitizeSiteCfg} from "./site-gen.mjs";

const BURST_HITS = new Map();
let cachedFaviconSvg = null;
// Run outbound Stripe HTTP calls outside Postgres transactions and advisory
// locks: on a cache miss inside transaction(), stripeFetch throws a sentinel
// that rolls back cleanly; handleRequest executes the HTTP call outside every
// lock, caches the response for this request only, and replays the transaction.
const stripeCtx = new AsyncLocalStorage();
const isStripeDefer = (err) => !!(err && err.code === "HB_STRIPE_FETCH");
async function stripeFetch(url, init = {}) {
  const cache = stripeCtx.getStore();
  if (!cache) return fetch(url, init);
  const method = String(init.method || "GET").toUpperCase();
  const headers = init.headers || {};
  const idem = headers["Idempotency-Key"] || headers["idempotency-key"] || "";
  const bodyStr = init.body ? String(init.body) : "";
  const key = method + "|" + url + "|" + idem + "|" + (idem ? "" : sha(bodyStr));
  if (cache.has(key)) {
    const cached = cache.get(key);
    if (cached.networkError) throw new Error("Stripe fetch failed");
    return new Response(cached.text, { status: cached.status, headers: { "content-type": cached.contentType } });
  }
  const err = new Error("Stripe fetch deferred outside DB transaction");
  err.code = "HB_STRIPE_FETCH";
  err.req = { key, url, method, headers, body: bodyStr || undefined };
  throw err;
}
function allowBurst(bucket, ip, limit) {
  const min = Math.floor(Date.now() / 60000);
  if (BURST_HITS.size > 4000) {
    for (const [k, v] of BURST_HITS) if (v.min < min - 1) BURST_HITS.delete(k);
    while (BURST_HITS.size > 4000) {
      const oldest = BURST_HITS.keys().next().value;
      if (oldest === undefined) break;
      BURST_HITS.delete(oldest);
    }
  }
  const key = bucket + ":" + String(ip || "unknown");
  const cur = BURST_HITS.get(key);
  if (!cur || cur.min !== min) { BURST_HITS.set(key, { min, n: 1 }); return true; }
  if (cur.n >= limit) return false;
  cur.n++;
  return true;
}
function rateLimitedResp(origin, message = "Too many requests right now. Wait a minute and try again.") {
  return withCors(json(429, { ok: false, error: "limit", message }, { "retry-after": "60" }), origin);
}

export const PLANS = {
  season: { id: "season", amount: 999, label: "$9.99" },
  year: { id: "year", amount: 1999, label: "$19.99" }
};
export const CONSENT_VERSION = "2026-11-10-card";
// A one-time parent check. Stripe emails the receipt, then we refund it in full.
// Not a plan payment, and not a new environment variable.
export const VERIFY_CENTS = 50;
// Stripe joins the account prefix, "* ", and this suffix. KEYSTONE* HUSTLE BLDR is 21 characters, under the 22-character card line.
export const STATEMENT_SUFFIX = "HUSTLE BLDR";
// Booking counts are analytics only; trial access is based on its end date.
export const GRACE_DAYS = 7;
export const TRIAL_DAYS = 14;

export function trialLengthDays() {
  const raw = process.env.TRIAL_DAYS;
  if (raw == null || String(raw).trim() === "") return TRIAL_DAYS;
  const days = Number(raw);
  if (!Number.isFinite(days) || days < 1 || days > 366) return TRIAL_DAYS;
  return Math.floor(days);
}

export function trialBlurb() {
  return "Your website, booking requests, and flyer downloads are included for " + trialLengthDays() + " days after first publish. After that, a parent chooses a plan to continue. You are never charged automatically.";
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export function niceDate(iso) {
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return "";
  return MONTHS[d.getUTCMonth()] + " " + d.getUTCDate() + ", " + d.getUTCFullYear();
}

// A season is sold by its end date. Someone who buys (or renews) in the last
// weeks of a season would pay full price for a few days, so once fewer than
// SEASON_MIN_DAYS remain the offer is the NEXT season: the page is covered
// from today through that later end date for the same price.
export const SEASON_MIN_DAYS = 30;
export function seasonOffer(now = new Date()) {
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth();
  const end = (yy, month, day) => new Date(Date.UTC(yy, month, day, 23, 59, 59)).toISOString();
  const summer = (yy) => ({
    id: "summer",
    name: "Summer season, May–Aug",
    end: end(yy, 7, 31),
    includes: "Website, booking requests, private messages, flyers, calendar and job tracker for every kid at home, through August 31, " + yy + "."
  });
  const winter = (endYear) => ({
    id: "winter",
    name: "Winter season, Nov–Mar",
    end: end(endYear, 2, 31),
    includes: "Website, booking requests, private messages, flyers, calendar and job tracker for every kid at home, through March 31, " + endYear + "."
  });
  const tooShort = (offer) => Date.parse(offer.end) - now.getTime() < SEASON_MIN_DAYS * 864e5;
  if (m >= 3 && m <= 7) {
    const offer = summer(y);
    return tooShort(offer) ? winter(y + 1) : offer;
  }
  const endYear = m >= 8 ? y + 1 : y;
  const offer = winter(endYear);
  return tooShort(offer) ? summer(endYear) : offer;
}

export function yearOffer(now = new Date()) {
  const end = new Date(now.getTime() + 365 * 864e5).toISOString();
  return {
    id: "year",
    name: "Full year",
    end,
    includes: "Everything in the season plan for 365 days, through " + niceDate(end) + "."
  };
}

export function planOffer(planId, now = new Date()) {
  return planId === "year" ? yearOffer(now) : seasonOffer(now);
}

function reminderBucket(days, withEarly) {
  if (days === 0) return 0;
  if (days >= 1 && days <= 3) return 3;
  if (withEarly && days >= 4 && days <= 14) return 14;
  return null;
}
function daysWords(days) {
  return days === 0 ? "today" : days === 1 ? "tomorrow" : "in " + days + " days";
}

function utcDay(ms) {
  const d = new Date(ms);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

export function daysUntil(endIso, now = Date.now()) {
  const end = Date.parse(endIso || "");
  if (!Number.isFinite(end)) return null;
  return Math.round((utcDay(end) - utcDay(now)) / 864e5);
}

const sha = (s) => createHash("sha256").update(String(s)).digest("hex");
const rand = (n = 32) => randomBytes(n).toString("hex");

function safeEqual(a, b) {
  const ba = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  if (ba.length !== bb.length) return false;
  return timingSafeEqual(ba, bb);
}

function testMode() { return process.env.PUBLISH_TEST_MODE === "1"; }
function paywallMode() { return testMode() ? (process.env.PAYWALL_MODE || "test") : "stripe"; }

function emailOk(email) {
  const e = String(email || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) || e.length > 120) return "";
  return e;
}

// Gmail ignores dots and +tags, and googlemail.com is the same inbox.
// The trial follows that inbox, not the spelling used at sign-in.
export function canonicalEmail(email) {
  const e = emailOk(email);
  if (!e) return "";
  const at = e.lastIndexOf("@");
  let local = e.slice(0, at);
  let domain = e.slice(at + 1);
  if (domain === "googlemail.com") domain = "gmail.com";
  if (domain === "gmail.com") local = local.split("+")[0].replace(/\./g, "");
  return local + "@" + domain;
}

function trialKey(email) {
  const canon = canonicalEmail(email);
  return canon ? "trials/" + sha(canon) + ".json" : "";
}

function json(status, body, extra = {}) {
  return { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control":"no-store", "x-content-type-options":"nosniff", ...extra }, body: JSON.stringify(body) };
}

// Every host-made HTML page: never framed by another site (the job, cancel
// and admin pages carry buttons), and never leaks its own address — several
// of those addresses are private links — to a site the visitor clicks out to.
function html(status, markup) {
  return { status, headers: { "content-type": "text/html; charset=utf-8", "content-security-policy": "default-src 'self'; script-src 'none'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; form-action 'self'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'", "x-content-type-options": "nosniff", "cache-control": "no-store", "x-frame-options": "DENY", "referrer-policy": "no-referrer", "permissions-policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()" }, body: markup };
}

// One look for the small pages the host writes itself (taking a break, cancel
// a request, a receipt, the privacy notice ...). Inline styles only: these are
// also served under the published-page sandbox, which allows nothing else.
const SHELL_CSS = "body{margin:0;background:#F7F4EE;color:#16201C;font:16px/1.6 'Barlow',system-ui,-apple-system,Segoe UI,Roboto,sans-serif;-webkit-font-smoothing:antialiased}"
  + ".hb-top{background:#FFFFFF;border-bottom:1px solid #E5E0D6;padding:14px 20px;display:flex;align-items:center;justify-content:space-between;gap:12px}"
  + ".hb-top a{color:#16201C;text-decoration:none;font-weight:800;font-size:18px;letter-spacing:-.01em;display:inline-flex;align-items:center;gap:8px}"
  + ".hb-top a::before{content:'';width:10px;height:18px;border-radius:4px;background:#CF4335;display:inline-block}"
  + "main{max-width:40rem;margin:2rem auto;padding:2rem 1.75rem 2.25rem;background:#FFFFFF;border:1px solid #E5E0D6;border-radius:20px;box-shadow:0 12px 32px -12px rgba(22,32,28,.1)}"
  + "main.wide{max-width:48rem}"
  + "h1{font-size:clamp(1.55rem,3vw,1.95rem);line-height:1.15;letter-spacing:-.02em;font-weight:800;margin:0 0 .85rem;color:#16201C}"
  + "h2{font-size:1.2rem;line-height:1.25;letter-spacing:-.01em;font-weight:700;margin:1.75rem 0 .5rem;color:#16201C}"
  + "a{color:#245B45;font-weight:600;text-underline-offset:3px}p{margin:.65rem 0;color:#2C3A33}"
  + "button,.hb-btn{font:700 16px 'Barlow',system-ui,sans-serif;min-height:44px;padding:11px 20px;border-radius:12px;border:1.5px solid #245B45;background:#245B45;color:#FFFFFF;cursor:pointer;margin:8px 8px 6px 0;text-decoration:none;display:inline-flex;align-items:center;justify-content:center;gap:6px;transition:transform .12s ease,background .15s ease}"
  + "button:hover,.hb-btn:hover{background:#1D4A38;transform:translateY(-1px)}"
  + "button.alt,.hb-btn.alt{background:#FFFFFF;color:#16201C;border-color:#D4CFC4}button.alt:hover,.hb-btn.alt:hover{background:#F4F1EA}"
  + "textarea,input[type=text],input[type=email],input[type=number],input[type=datetime-local],select{display:block;width:100%;box-sizing:border-box;margin-top:6px;min-height:44px;font:16px 'Barlow',system-ui,sans-serif;padding:10px 12px;border:1.5px solid #D4CFC4;border-radius:12px;background:#FFFFFF;color:#16201C}"
  + "textarea:focus,input:focus,select:focus{outline:none;border-color:#245B45;box-shadow:0 0 0 3px rgba(36,91,69,.18)}"
  + "fieldset{margin:14px 0;padding:14px 16px;border:1px solid #E5E0D6;border-radius:14px;background:#FAF8F4}summary{cursor:pointer;font-weight:700;padding:12px 0;color:#16201C}button:disabled{opacity:.55;cursor:not-allowed;transform:none}"
  + ".hb-foot{max-width:40rem;margin:0 auto 2.5rem;padding:0 1.25rem;font-size:14px;color:#53625A;text-align:center}.hb-foot a{color:#53625A;font-weight:500}"
  + "@media (max-width:520px){main{margin:.75rem;padding:1.35rem 1.15rem 1.75rem;border-radius:16px}}";
function shell(status, title, inner, opts = {}) {
    const res = html(status, `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>${mailEscape(title)}</title><style>${SHELL_CSS}</style></head><body>
<div class="hb-top"><a href="/">Hustle Builder</a></div>
<main${opts.wide ? ' class="wide"' : ""}>${inner}</main>
<p class="hb-foot">© 2026 Hustle Builder · <a href="/privacy">Privacy</a> · <a href="/security">Security</a> · <a href="/retention">Retention</a> · <a href="/terms">Terms</a> · <a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a></p>
</body></html>`);
    res.headers["content-security-policy"] = "default-src 'none'; style-src 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'";
    return res;
}
const SUPPORT_EMAIL = "support@hustlebuilder.org";

function redirect(location) {
  return { status: 302, headers: { location, "cache-control": "no-store" }, body: "" };
}

async function readJson(key) {
  const raw = await (await store()).get(key);
  if (!raw) return null;
  try { return JSON.parse(raw); }
  catch { return null; }
}
async function writeJson(key, value) {
  await (await store()).put(key, JSON.stringify(value));
}

async function accountByEmail(email) {
  const id = await (await store()).get("email/" + sha(email));
  if (!id) return null;
  return readJson("accounts/" + id.trim() + ".json");
}
const SESSION_TOKEN = /^[a-f0-9]{64}$/i;
const BEARER_TOKEN = /^Bearer\s+([a-f0-9]{64})$/i;
// A parent can be signed in on several devices at once — the kid's tablet
// where the page was built, the parent's own phone, a laptop. Each sign-in
// gets its own token; account.sessions lists them ({h: token hash, exp, at}).
// Signing in on one device no longer signs out the others (it used to, which
// locked the kid's saved draft the moment a parent checked bookings on their
// phone). account.tokenHash / sessionExpiresAt still mirror the newest
// session so older records and a code rollback keep working.
export const MAX_SESSIONS = 10;
function liveSessions(account, now = Date.now()) {
  const out = [];
  const seen = new Set();
  const add = (h, exp, at) => {
    h = String(h || "");
    if (!/^[a-f0-9]{64}$/.test(h) || seen.has(h)) return;
    if (exp && Number(exp) <= now) return;
    seen.add(h);
    out.push({ h, exp: Number(exp) || now + SESSION_COOKIE_MAX_AGE * 1000, at: at || "" });
  };
  if (account && Array.isArray(account.sessions)) for (const item of account.sessions) if (item) add(item.h, item.exp, item.at);
  if (account && account.tokenHash) add(account.tokenHash, account.sessionExpiresAt, "");
  return out;
}
function mirrorNewestSession(account) {
  const list = Array.isArray(account.sessions) ? account.sessions : [];
  const newest = list[list.length - 1];
  account.tokenHash = newest ? newest.h : "";
  if (newest) account.sessionExpiresAt = newest.exp; else delete account.sessionExpiresAt;
}
// Start a new device session. Returns the raw token (shown once, to the
// device that signed in). The oldest sessions beyond MAX_SESSIONS end.
async function startSession(account) {
  const token = rand(32);
  const now = Date.now();
  const list = liveSessions(account, now);
  list.push({ h: sha(token), exp: now + SESSION_COOKIE_MAX_AGE * 1000, at: new Date(now).toISOString() });
  const s = await store();
  while (list.length > MAX_SESSIONS) { const old = list.shift(); await s.del("tokens/" + old.h); }
  // Expired sessions dropped by liveSessions also lose their pointers.
  for (const item of Array.isArray(account.sessions) ? account.sessions : []) {
    if (item && item.h && !list.some((x) => x.h === item.h)) await s.del("tokens/" + item.h);
  }
  if (account.tokenHash && !list.some((x) => x.h === account.tokenHash)) await s.del("tokens/" + account.tokenHash);
  account.sessions = list;
  account.sessionVersion = 2;
  mirrorNewestSession(account);
  await s.put("tokens/" + sha(token), account.id);
  return token;
}
// End one device's session (token given), or every session (token null).
async function endSessions(account, token) {
  const s = await store();
  const drop = token ? sha(token) : null;
  const keep = [];
  for (const item of liveSessions(account, 0)) {
    if (drop === null || item.h === drop) await s.del("tokens/" + item.h);
    else keep.push(item);
  }
  account.sessions = keep.filter((item) => item.exp > Date.now());
  mirrorNewestSession(account);
}
async function accountByTokenValue(token) {
  if (!SESSION_TOKEN.test(String(token || ""))) return null;
  const h = sha(token);
  const id = await (await store()).get("tokens/" + h);
  if (!id) return null;
  const account = await readJson("accounts/" + id.trim() + ".json");
  if (!account || account.sessionVersion!==2) return null;
  if (!liveSessions(account).some((item) => safeEqual(item.h, h))) return null;
  return account;
}
// One-tap sign-in: the code email also carries a link that signs in the
// device it is opened on. It is the same login attempt as the code — same
// 20-minute life, single use, and using either one ends both. Opening the
// link (GET) only shows a button; the sign-in happens on the POST, so a mail
// scanner that pre-opens links cannot use it up or sign anyone in.
const SIGNIN_LINK = /^[a-f0-9]{48}$/;
async function dropSignInLink(account) {
  if (account && account.signinLinkHash) await (await store()).del("signinlinks/" + account.signinLinkHash + ".json");
  if (account) delete account.signinLinkHash;
}
async function issueSignInLink(account, expiresAt, draftCode = "") {
  await dropSignInLink(account);
  const token = rand(24);
  account.signinLinkHash = sha(token);
  const cleanDraft = /^[a-z0-9]{8}$/.test(String(draftCode || "").trim().toLowerCase()) ? String(draftCode).trim().toLowerCase() : "";
  await writeJson("signinlinks/" + account.signinLinkHash + ".json", { accountId: account.id, exp: expiresAt, ...(cleanDraft ? { draft: cleanDraft } : {}) });
  return token;
}
async function signInLinkRecord(token) {
  if (!SIGNIN_LINK.test(String(token || ""))) return null;
  const h = sha(token);
  const rec = await readJson("signinlinks/" + h + ".json");
  if (!rec || !(Number(rec.exp) > Date.now()) || !/^[a-f0-9]{8,32}$/.test(String(rec.accountId || ""))) return null;
  const account = await readJson("accounts/" + rec.accountId + ".json");
  if (!account || !account.signinLinkHash || !safeEqual(account.signinLinkHash, h)) return null;
  const draft = /^[a-z0-9]{8}$/.test(String(rec.draft || "")) ? String(rec.draft) : "";
  return { account, draft };
}
async function accountBySignInLink(token) {
  const hit = await signInLinkRecord(token);
  return hit ? hit.account : null;
}
function maskEmail(email) {
  const [user, domain] = String(email || "").split("@");
  if (!domain) return "";
  return (user.length <= 2 ? user[0] + "•" : user.slice(0, 2) + "•".repeat(Math.min(6, user.length - 2))) + "@" + domain;
}

// Everything a successful sign-in does, by code or by emailed link: mark the
// email verified, start this device's session, and send the one welcome note.
async function completeSignIn(account, origin) {
  const email = account.email;
    const firstVerification = !account.emailVerifiedAt;
    account.emailVerifiedAt = new Date().toISOString();
    await noteFunnel("parent_verified");
    await dropSignInLink(account);
    const token = await startSession(account);
    await saveAccount(account);
    if (firstVerification) {
      await sendMail({
        to: email,
        ownerId: account.id,
        replyTo: supportReply(),
        forParent: true,
        origin,
        subject: "You’re in! Welcome to Hustle Builder",
        text: "Your parent email is verified, and you’re signed in. Return to Hustle Builder to finish setting up your account and manage your family’s pages and bookings." + (String(process.env.BOOKING_FROM || "").trim() ? "\n\nBooking requests from neighbors come by email from " + String(process.env.BOOKING_FROM).replace(/^.*</, "").replace(/>.*$/, "").trim() + ". Add that address to your contacts so they don’t land in spam." : "")
      });
    }
  return { token };
}

// The raw session token this request carries (cookie first, then Bearer).
function requestToken(headers) {
  const cookieToken = cookieValue(headers && (headers.cookie || headers.Cookie), SESSION_COOKIE);
  if (SESSION_TOKEN.test(cookieToken)) return cookieToken;
  const m = String((headers && (headers.authorization || headers.Authorization)) || "").match(BEARER_TOKEN);
  return m ? m[1] : "";
}
async function accountByToken(header) {
  const m = String(header || "").match(BEARER_TOKEN);
  if (!m) return null;
  return accountByTokenValue(m[1]);
}

// Parent sessions also travel as an HttpOnly cookie, so a script running on a
// published page (same origin) cannot read the token out of localStorage.
// Server-side session tokens have no expiry of their own: a token stays valid
// until a new sign-in replaces it or the account is deleted. The cookie
// mirrors that with a long Max-Age; the server stays the source of truth, so
// replacing the token kills old cookies and Bearer tokens at once.
const SESSION_COOKIE = "hb_session";
const SESSION_COOKIE_MAX_AGE = 180 * 86400;
function sessionCookieHeader(token) {
  return SESSION_COOKIE + "=" + token + "; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=" + SESSION_COOKIE_MAX_AGE;
}
function clearSessionCookieHeader() {
  return SESSION_COOKIE + "=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0";
}
function cookieValue(header, name) {
  for (const part of String(header || "").split(";")) {
    const eq = part.indexOf("=");
    if (eq < 0) continue;
    if (part.slice(0, eq).trim() === name) return part.slice(eq + 1).trim();
  }
  return "";
}
async function accountFromRequest(req) {
  const headers = (req && req.headers) || {};
  const fromCookie = await accountByTokenValue(cookieValue(headers.cookie || headers.Cookie, SESSION_COOKIE));
  if (fromCookie) return fromCookie;
  return accountByToken(headers.authorization || headers.Authorization);
}
// Revocable kid-edit link token: strictly scoped to ONE slug on ONE family.
// Stored hashed (SHA-256) so reading page metadata never reveals a live link,
// and checked against meta.kidEdit.hash on every request so revoking/rotating
// kills the link instantaneously. NEVER used by accountFromRequest() / me().
async function kidEditSessionFromRequest(req) {
  const headers = (req && req.headers) || {};
  const raw = String(headers["x-hb-kid-edit"] || headers["X-HB-Kid-Edit"] || "").trim().toLowerCase();
  if (!/^[a-f0-9]{32}$/.test(raw)) return null;
  const hash = sha(raw);
  const rec = await readJson("kidedit/" + hash + ".json");
  if (!rec || !rec.accountId || !rec.slug) return null;
  const slug = String(rec.slug).trim().toLowerCase();
  const meta = await readJson("pages/" + slug + ".json");
  if (!meta || meta.accountId !== rec.accountId) return null;
  if (!meta.kidEdit || meta.kidEdit.hash !== hash) return null;
  if (meta.status === "down") return null;
  const account = await readJson("accounts/" + rec.accountId + ".json");
  if (!account || !slugsOf(account).includes(slug)) return null;
  return { account, meta, slug, tokenHash: hash };
}
// A draft code is not a login. The parent who saved it (accountId) may read
// and update it. An older row with no accountId stays with the account that
// already points at that code. Anyone else gets a new draft instead of this one.
function draftOwnedBy(rec, account, code) {
  if (!rec || !account) return false;
  if (rec.accountId) return rec.accountId === account.id;
  return !!code && account.draftCode === code;
}

// The build behind a published page is kept as long as that page exists —
// a family on a year plan must still be able to edit the website and print
// flyers in month eleven. Only builds with no page follow the 90-day rule.
async function draftPinned(code, rec) {
  const slug = String((rec && rec.pageSlug) || "");
  if (!/^[a-z0-9][a-z0-9-]{1,40}$/.test(slug)) return false;
  const meta = await readJson("pages/" + slug + ".json");
  return !!(meta && meta.draftCode === code && rec && meta.accountId === rec.accountId);
}
async function draftFresh(code, rec) {
  if (!rec) return false;
  if (Date.now() - Date.parse(rec.updatedAt || 0) <= DRAFT_MS) return true;
  return draftPinned(code, rec);
}

// Every kid's build, for the parent on any device. A family can have five or
// more kids, each with their own server draft; account.builds keeps a small
// summary of each one ({code: {first, biz, at, slug}}) so the account screen
// can list them all and open any of them — website, flyers, jobs — without
// reading every (photo-heavy) draft. It follows the drafts' 90-day life.
const MAX_BUILDS = 40;
function noteBuild(account, code, draft, extra = {}) {
  if (!account || !/^[a-z0-9]{8}$/.test(String(code || ""))) return;
  const map = account.builds && typeof account.builds === "object" && !Array.isArray(account.builds) ? account.builds : {};
  const prev = map[code] || {};
  const d = draft && typeof draft === "object" ? draft : {};
  map[code] = {
    first: clipField(d.first != null ? d.first : prev.first, 40),
    biz: clipField(d.bizName != null ? d.bizName : prev.biz, 80),
    at: extra.at || new Date().toISOString(),
    ...(extra.slug || prev.slug ? { slug: String(extra.slug || prev.slug) } : {})
  };
  // Builds behind a page (slug) stay listed; familyBuilds checks the page.
  const entries = Object.entries(map).filter(([, v]) => v && (v.slug || Date.now() - Date.parse(v.at || 0) <= DRAFT_MS));
  entries.sort((a, b) => String(b[1].at).localeCompare(String(a[1].at)));
  account.builds = Object.fromEntries(entries.slice(0, MAX_BUILDS));
}
// Drafts saved before account.builds existed are found once through the
// owner index (draftby/<account>/<code>) and summarised.
async function familyBuilds(account) {
  const s = await store();
  let changed = false;
  if (!account.buildsIndexed) {
    const candidateCodes = new Set();
    if (typeof s.list === "function") {
      for (const key of await s.list("draftby/" + account.id + "/")) candidateCodes.add(key.split("/").pop());
    }
    if (/^[a-z0-9]{8}$/.test(String(account.draftCode || ""))) candidateCodes.add(String(account.draftCode));
    for (const slug of slugsOf(account)) {
      const meta = await readJson("pages/" + slug + ".json");
      if (meta && meta.accountId === account.id && /^[a-z0-9]{8}$/.test(String(meta.draftCode || ""))) candidateCodes.add(String(meta.draftCode));
    }
    for (const code of candidateCodes) {
      if (account.builds && account.builds[code]) continue;
      const rec = await readJson("drafts/" + code + ".json");
      if (!rec || !draftOwnedBy(rec, account, code) || !(await draftFresh(code, rec))) continue;
      noteBuild(account, code, rec.draft, { at: rec.updatedAt, ...(rec.pageSlug ? { slug: rec.pageSlug } : {}) });
    }
    account.buildsIndexed = true;
    changed = true;
  }
  const map = account.builds && typeof account.builds === "object" ? account.builds : {};
  const list = [];
  for (const [code, v] of Object.entries(map)) {
    if (!v || (Date.now() - Date.parse(v.at || 0) > DRAFT_MS && !(v.slug && await draftPinned(code, { pageSlug: v.slug, accountId: account.id })))) { delete map[code]; changed = true; continue; }
    // A build with no name and no page yet is an empty starter, not a kid.
    if (!v.first && !v.biz && !v.slug) continue;
    list.push({ code, kid: v.first || "", business: v.biz || "", label: v.biz || v.first || "Untitled page", slug: v.slug || "", updatedAt: v.at || "" });
  }
  list.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
  return { list, changed };
}

// The operator view at /admin is gated by the same ADMIN_SECRET as
// /api/admin/restore, but a correct password trades for a random HttpOnly
// cookie session (same shape as the parent sessions above), so the secret
// itself is typed once into a form and never sits in browser storage.
const ADMIN_COOKIE = "hb_admin";
const ADMIN_COOKIE_MAX_AGE = 12 * 3600;
function adminCookieHeader(token) {
  return ADMIN_COOKIE + "=" + token + "; HttpOnly; Secure; SameSite=Strict; Path=/admin; Max-Age=" + ADMIN_COOKIE_MAX_AGE;
}
function clearAdminCookieHeader() {
  return ADMIN_COOKIE + "=; HttpOnly; Secure; SameSite=Strict; Path=/admin; Max-Age=0";
}
async function issueAdminSession() {
  const token = rand(32);
  await writeJson("adminsessions/" + sha(token) + ".json", { exp: Date.now() + ADMIN_COOKIE_MAX_AGE * 1000, version:2 });
  return token;
}
async function adminAuthed(headers) {
  const token = cookieValue(headers && (headers.cookie || headers.Cookie), ADMIN_COOKIE);
  if (!/^[a-f0-9]{64}$/.test(token)) return false;
  const key = "adminsessions/" + sha(token) + ".json";
  const rec = await readJson(key);
  if (!rec || rec.version!==2) return false;
  if (Number(rec.exp) <= Date.now()) {
    await (await store()).del(key);
    return false;
  }
  return true;
}
async function dropAdminSession(headers) {
  const token = cookieValue(headers && (headers.cookie || headers.Cookie), ADMIN_COOKIE);
  if (/^[a-f0-9]{64}$/.test(token)) await (await store()).del("adminsessions/" + sha(token) + ".json");
}
async function saveAccount(account) {
  // Keep the later end. A denied card on a second login must not shorten
  // a trial that the same Gmail inbox already has.
  if(account.trialEndsAt){
    const key=trialKey(account.email);
    if(key){
      const old=await readJson(key)||{};
      const oldEnd=Date.parse(old.trialEndsAt||"");
      const newEnd=Date.parse(account.trialEndsAt);
      const deniedShorten=account.trialDenied&&Number.isFinite(oldEnd)&&Number.isFinite(newEnd)&&oldEnd>newEnd;
      if(!deniedShorten){
        await writeJson(key,{...old,trialStartedAt:account.trialStartedAt,trialEndsAt:account.trialEndsAt});
      }
    }
  }
  await writeJson("accounts/" + account.id + ".json", account);
  await (await store()).put("email/" + sha(account.email), account.id);
  if (account.tokenHash) await (await store()).put("tokens/" + account.tokenHash, account.id);
}

// Friends & family comp: the operator can mark an account free with no
// payment and no end date (account.comp, set only from the admin view —
// there is no self-serve path). The flag is honored inside these paywall
// helpers, so a comped account counts as paid everywhere the state is
// decided: its page never pauses for payment reasons, no trial clock
// applies, and the renewal cron skips it entirely.
function comped(account) {
  return !!(account && account.comp === true);
}

function paid(account, now = Date.now()) {
  if (comped(account)) return true;
  return !!(account && account.paidUntil && Date.parse(account.paidUntil) > now);
}

// The page can go online only after a finished parent check: a refunded 50¢
// card charge, or a real plan payment. A checkbox by itself is not enough.
function consentReady(account) {
  if (!account || !account.consentAt) return false;
  if (account.consentMethod === "plan_payment") return true;
  if (account.consentMethod === "card_charge") return !!account.consentRefundedAt;
  return false;
}

function markPlanConsent(account, paymentIntent) {
  if (!account) return;
  if (account.consentMethod === "card_charge" && account.consentAt && account.consentRefundedAt) return;
  if (!account.consentAt) account.consentAt = new Date().toISOString();
  account.consentMethod = "plan_payment";
  account.consentVersion = account.consentVersion || CONSENT_VERSION;
  account.noticeAcceptedAt = account.noticeAcceptedAt || account.consentAt;
  if (/^pi_[A-Za-z0-9_]+$/.test(String(paymentIntent || ""))) account.consentPaymentIntent = paymentIntent;
}

// A plan can be bought when nothing is paid, and renewed early once it is
// inside its last RENEW_WINDOW_DAYS (the reminder emails go out in that
// window). An early renewal is added on to the current end date, so no paid
// time is lost. A plan with more time left than that has nothing to buy yet.
export const RENEW_WINDOW_DAYS = 30;
// The promise on the Terms page: a full refund when asked within this many
// days of a payment. The operator issues it from the admin view.
export const REFUND_DAYS = 14;
function renewable(account, now = Date.now()) {
  if (!account || comped(account)) return false;
  if (!paid(account, now)) return true;
  return Date.parse(account.paidUntil) - now <= RENEW_WINDOW_DAYS * 864e5;
}
// The 14 days start at parent consent or at first publish, whichever
// happens first. Opening a checkout, paid or not, does not start them.
function beginTrial(account, now = Date.now()) {
  if (!account || account.trialDenied || account.trialEndsAt) return false;
  account.trialStartedAt = new Date(now).toISOString();
  account.trialEndsAt = new Date(now + trialLengthDays() * 864e5).toISOString();
  return true;
}

// A card that already started a trial cannot start another one, even under
// a new email. The parent goes straight to a paid plan.
function denyTrial(account, now = Date.now()) {
  if (!account || account.trialEndsAt) return;
  account.trialDenied = "card";
  const past = new Date(now - 1000).toISOString();
  account.trialStartedAt = past;
  account.trialEndsAt = past;
}

function fingerprintOk(value) {
  return /^[A-Za-z0-9]{8,40}$/.test(String(value || "")) ? String(value) : "";
}

async function cardTrialUsed(fingerprint) {
  const fp = fingerprintOk(fingerprint);
  if (!fp) return false;
  return !!(await readJson("cardtrials/" + fp + ".json"));
}

async function noteCardTrial(account) {
  const fp = fingerprintOk(account && account.cardFingerprint);
  if (!fp || !account.trialEndsAt || account.trialDenied) return;
  const key = "cardtrials/" + fp + ".json";
  if (await readJson(key)) return;
  await writeJson(key, { at: new Date().toISOString(), trialEndsAt: account.trialEndsAt });
}

async function applyConsentTrial(account, fingerprint) {
  const fp = fingerprintOk(fingerprint);
  if (fp) account.cardFingerprint = fp;
  if (account.trialEndsAt || account.trialDenied) {
    await noteCardTrial(account);
    return;
  }
  if (fp && await cardTrialUsed(fp)) {
    denyTrial(account);
    return;
  }
  beginTrial(account);
  await noteCardTrial(account);
}

async function cardFingerprintFromSession(session) {
  const pi = session && session.payment_intent;
  const inline = pi && typeof pi === "object" && pi.payment_method && typeof pi.payment_method === "object"
    ? pi.payment_method.card && pi.payment_method.card.fingerprint : "";
  const ready = fingerprintOk(inline);
  if (ready) return ready;
  const id = paymentIntentId(session);
  if (!id || paywallMode() !== "stripe" || !process.env.STRIPE_SECRET_KEY) return "";
  try {
    const r = await stripeFetch("https://api.stripe.com/v1/payment_intents/" + encodeURIComponent(id) + "?expand[]=payment_method", {
      headers: { Authorization: "Bearer " + process.env.STRIPE_SECRET_KEY },
      signal: AbortSignal.timeout(8000)
    });
    if (!r.ok) return "";
    const data = await r.json();
    const method = data && data.payment_method;
    const fp = method && typeof method === "object" ? method.card && method.card.fingerprint : "";
    return fingerprintOk(fp);
  } catch (e) { if (isStripeDefer(e)) throw e; return ""; }
}

function planBase(account, now = Date.now()) {
  return paid(account, now) && !comped(account) ? new Date(account.paidUntil) : new Date(now);
}

// Family plan: one account can hold several kid pages under its single
// trial/payment. account.slug stays the first (primary) address — payloads
// and older records speak of it in the singular — and account.slugs is the
// full set. Accounts written before the family plan carry only the single
// field, so reads derive the set from both and writes keep the array in
// step. A page record (pages/<slug>.json) names its account in accountId
// and stays the lookup of record for which family a page belongs to.
function slugsOf(account) {
  const set = [];
  const push = (v) => {
    const s = String(v || "").trim().toLowerCase();
    if (s && !set.includes(s)) set.push(s);
  };
  if (account) {
    if (Array.isArray(account.slugs)) account.slugs.forEach(push);
    push(account.slug);
  }
  return set;
}

function addAccountSlug(account, slug) {
  const s = String(slug || "").trim().toLowerCase();
  if (!s) return;
  const set = slugsOf(account);
  if (!set.includes(s)) set.push(s);
  account.slugs = set;
  if (!account.slug) account.slug = s;
}

function swapAccountSlug(account, from, next) {
  const set = slugsOf(account).map((s) => (s === from ? next : s));
  account.slugs = [...new Set(set)];
  if (account.slug === from) account.slug = next;
}

function graceLeftDays(account, now = Date.now()) {
  const end = Date.parse(account && account.paidUntil || "");
  if (!Number.isFinite(end) || end > now) return 0;
  const left = end + GRACE_DAYS * 864e5 - now;
  if (left <= 0) return 0;
  return Math.max(1, Math.ceil(left / 864e5));
}

function inGrace(account, now = Date.now()) {
  if (comped(account)) return false;
  return graceLeftDays(account, now) > 0;
}

function onBreak(account, now = Date.now()) {
  if (comped(account)) return false;
  const end = Date.parse(account && account.paidUntil || "");
  if (!Number.isFinite(end)) return false;
  return now > end + GRACE_DAYS * 864e5;
}

function hasRefundedReceipt(account) {
  return Array.isArray(account && account.receipts) && account.receipts.some((r) => r && r.refundedAt);
}

function trialClockOpen(account, now = Date.now()) {
  const end = Date.parse(account && account.trialEndsAt || "");
  if (!Number.isFinite(end)) return !hasRefundedReceipt(account);
  return end > now;
}

function trialDaysLeft(account, now = Date.now()) {
  if (!account || !account.trialEndsAt) return hasRefundedReceipt(account) ? 0 : trialLengthDays();
  const days = daysUntil(account.trialEndsAt, now);
  if (days == null) return 0;
  return Math.max(0, days);
}

function trialOver(account, used, now = Date.now()) {
  if (!account || paid(account, now) || inGrace(account, now)) return false;
  if (!account.trialEndsAt && slugsOf(account).length === 0 && !hasRefundedReceipt(account)) return false;
  return !trialClockOpen(account, now);
}

function firstName(name) {
  const part = String(name || "").trim().split(/\s+/)[0] || "Neighbor";
  return part.slice(0, 40);
}

function streetOnly(address) {
  return String(address || "").replace(/^\s*\d+\s*/, "").split(",")[0].trim().slice(0, 80);
}

function applyPlan(account, planId, now = new Date()) {
  const offer = planOffer(planId, now);
  account.plan = planId === "year" ? "year" : "season";
  account.planName = offer.name;
  account.paidUntil = offer.end;
  account.payMode = paywallMode();
  if (!account.renewToken) account.renewToken = rand(16);
}

async function trialCount(email) {
  const rec = (await readJson(trialKey(email))) || (await readJson("trials/" + sha(email) + ".json"));
  const n = rec && Number(rec.used);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

async function setTrialCount(email, used) {
  const key = trialKey(email);
  await writeJson(key, { ...(await readJson(key) || {}), used, at: new Date().toISOString() });
}

async function rememberAccount(account) {
  if(account?.id)await (await store()).put('planacct/'+account.id,account.id);
}
async function trackedAccounts() {
  const s=await store();
  return [...new Set([...(await readJson('plan-ids.json')||[]),...(await s.list('planacct/')).map(k=>k.slice(9))])];
}

async function trackPlan(account) {
  if (!account || !account.paidUntil) return;
  await rememberAccount(account);
}

const REQUEST_KEEP_MS=30*864e5;
async function removeRequestArtifacts(row,accountId) {
  const s=await store();
  if(row.actionToken)await s.del('jobact/'+row.actionToken);
  if(row.cancelToken)await s.del('cancels/'+row.cancelToken+'.json');
  if(row.eventToken && /^[a-f0-9]{32,80}$/i.test(row.eventToken))await s.del('events/'+row.eventToken.toLowerCase()+'.json');
  if(row.idempotencyKey)await s.del('bookingids/'+accountId+'/'+row.idempotencyKey);
}
async function loadRequests(accountId) {
  const rows=(await readJson('requests/'+accountId+'.json'))||[],keep=[];
  for(const row of rows){if(bookingExpiry(row)>Date.now())keep.push(row);else await removeRequestArtifacts(row,accountId);}
  if(keep.length!==rows.length)await saveRequests(accountId,keep);
  return keep;
}

// Every visit is held for one hour. Two visits clash when those hours overlap.
// A request without a clock time ("Saturday") is a day the family still has to
// agree on, so it never clashes.
const VISIT_MINUTES = 60;
function wallMinutes(start) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(String(start || ""));
  return m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) / 60000 : null;
}
const hasClock = (when) => /\d{1,2}:\d{2}\s*[ap]\.?m/i.test(String(when || ""));
// Bookings of the same kid's business in the hour that begins at start.
function sameTime(rows, start, { slug, gearBusinessId, skip, statuses = ["confirmed"] }) {
  const at = wallMinutes(start);
  if (at == null) return [];
  return rows.filter((row) => row && row.id !== skip && row.kind !== "inquiry" && statuses.includes(row.status)
    && (row.slug === slug || (gearBusinessId && row.gearBusinessId === gearBusinessId))
    && hasClock(row.when) && wallMinutes(row.invite?.start) != null && Math.abs(wallMinutes(row.invite.start) - at) < VISIT_MINUTES);
}
// Confirmed hours only, with nothing about who booked them.
function busyTimes(rows, slug, meta) {
  const nowDay = new Date().toISOString().slice(0, 10);
  const pad2 = (n) => String(n).padStart(2, "0");
  const busy = [];
  for (const row of rows) {
    if (!row || row.kind === "inquiry" || row.status !== "confirmed") continue;
    const sameBiz = row.slug === slug || (meta.gearBusinessId && row.gearBusinessId === meta.gearBusinessId);
    if (!sameBiz) continue;
    const start = String((row.invite && row.invite.start) || "");
    const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(start);
    if (!m || start.slice(0, 10) < nowDay) continue;
    const mins = (+m[4]) * 60 + (+m[5]) + VISIT_MINUTES;
    const endH = Math.floor(mins / 60), endM = mins % 60;
    const end = endH < 24 ? `${m[1]}-${m[2]}-${m[3]}T${pad2(endH)}:${pad2(endM)}` : `${m[1]}-${m[2]}-${m[3]}T23:59`;
    busy.push([start.slice(0, 16), end]);
  }
  return busy;
}
// What a parent should know before saying yes: jobs already confirmed at this
// time, and other neighbors who are still waiting for the same time.
function clashNote(rows, row) {
  if (!row.invite?.start && !row.reschedule) return "";
  if (!(row.status === "new" || (row.status === "confirmed" && row.reschedule))) return "";
  if (!row.reschedule && !hasClock(row.when)) return "";
  const start = row.reschedule ? row.reschedule.start : row.invite.start;
  const where = { slug: row.slug, gearBusinessId: row.gearBusinessId, skip: row.id };
  const booked = sameTime(rows, start, where), waiting = sameTime(rows, start, { ...where, statuses: ["new"] });
  if (booked.length) return clashMessage(row, booked);
  if (waiting.length) return (waiting.length === 1 ? "Another neighbor wants" : waiting.length + " other neighbors want") + " this time too: " + waiting.slice(0, 3).map(clashLine).join("; ") + (waiting.length > 3 ? "; and more" : "") + ".";
  return "";
}
const clashLine = (row) => (row.service || "A job") + " for " + (row.firstName || "a neighbor") + ", " + (row.when || "");
function clashMessage(row, clashes) {
  return (row.kid || "Your kid") + " already has " + (clashes.length === 1 ? "a job" : clashes.length + " jobs") + " at that time: " + clashes.slice(0, 3).map(clashLine).join("; ") + (clashes.length > 3 ? "; and more" : "") + ".";
}

async function saveRequests(accountId, rows) {
  await writeJson("requests/" + accountId + ".json", rows);
}

async function activeCancel(token){
  const rec=await readJson('cancels/'+token+'.json');
  if(!rec)return null;
  // Older links used an arrival-based expiry. Follow the request itself
  // so an existing customer can still cancel an upcoming job.
  if(rec.accountId&&rec.requestId){
    const row=(await loadRequests(rec.accountId)).find(r=>r.id===rec.requestId);
    return row?rec:null;
  }
  return Number(rec.expiresAt||0)>Date.now()?rec:null;
}

function customerPhoneOnly(row) {
  const raw = String((row && row.fields && row.fields.contact) || "").trim();
  const hasReplyEmail = !!(row && row.replyTo && row.replyTo !== supportReply() && emailOk(row.replyTo));
  const hasContactEmail = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(raw);
  if (hasReplyEmail || hasContactEmail) return "";
  const match = raw.match(/(?:\+?1[\s.\-]?)?\(?\d{3}\)?[\s.\-]?\d{3}[\s.\-]?\d{4}\b/);
  const digits = (match ? match[0] : raw).replace(/[^\d+]/g, "");
  return /^\+?\d{10,15}$/.test(digits) ? digits : "";
}
function kidJob(row, account) {
  const held = row && row.status === "held";
  const place = !held && account && account.shareStreet ? (streetOnly(row.address) || "In your neighborhood") : "In your neighborhood";
  const price = agreedPrice(row);
  const venmoUrl = held ? "" : venmoPayUrl(account && account.venmo, {
    amount: price,
    note: venmoNote({ kid: row.kid || (row.calJob && row.calJob.kid) || "", service: row.service, when: row.when })
  });
  return {
    id: row.id,
    businessKey: row.slug || row.business || row.kid || "",
    kid: row.kid || (row.calJob && row.calJob.kid) || "",
    business: row.business || "",
    service: row.service || "A job",
    when: row.when || "",
    start: !held && row.invite && row.invite.start ? String(row.invite.start) : "",
    firstName: row.firstName || "Neighbor",
    status: row.status || "new",
    ...(held ? { held: true } : {}),
    place,
    price,
    venmoUrl,
    series: row.series ? {index:row.series.index,total:row.series.total,kind:row.series.kind} : null,
    cancelRequested: !!row.cancelRequestedAt,
    reschedule: row.reschedule ? { start: row.reschedule.start, when: row.reschedule.when, requestedAt: row.reschedule.requestedAt } : null
  };
}
function venmoBits(account, row, { afterJob } = {}) {
  const url = venmoPayUrl(account && account.venmo, {
    amount: agreedPrice(row),
    note: venmoNote({
      kid: (row && (row.kid || (row.calJob && row.calJob.kid))) || "",
      service: row && row.service,
      when: row && row.when
    })
  });
  if (!url) return { text: "", html: "" };
  const line = afterJob ? "Pay after the job with Venmo." : "Pay with Venmo.";
  return {
    text: line + "\n" + url + "\n",
    html: "<p style=\"font:18px/1.45 system-ui,sans-serif\">" + mailEscape(line) + "</p>" + mailButton(url, "Pay with Venmo")
  };
}

// Job prices a neighbor would see. A number over $999 is refused at publish
// so a typo like $10000 cannot go live. An already published page is left
// as it is until the family publishes again.
export function pricesOverMax(html) {
  const found = [];
  const re = /\$\s*([0-9]{1,3}(?:,[0-9]{3})+|[0-9]+(?:\.[0-9]{1,2})?)/g;
  let match;
  const text = String(html || "");
  while ((match = re.exec(text))) {
    const n = Number(match[1].replace(/,/g, ""));
    if (Number.isFinite(n) && n > 999) found.push("$" + match[1]);
    if (found.length > 4) break;
  }
  return found;
}

async function checkoutSlug(account, raw) {
  const slug = String(raw || "").trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9-]{1,40}$/.test(slug)) return "";
  const meta = await readJson("pages/" + slug + ".json");
  if (meta && meta.accountId && meta.accountId !== account.id) return "";
  return slug;
}

function payLinks(origin, account) {
  const base = (origin || "") + "/api/renew/" + account.renewToken;
  return { season: base + "?plan=season", year: base + "?plan=year" };
}

// Apply a plan and report what it changed: the plan state from just before
// (so a refund can put it back) and how much time this payment added.
function grantPlan(account, planId) {
  const prev = { paidUntil: account.paidUntil || null, plan: account.plan || null, planName: account.planName || null };
  const base = planBase(account);
  applyPlan(account, planId, base);
  return { prev, addedMs: Math.max(0, Date.parse(account.paidUntil) - base.getTime()) };
}

// Playtester code. One season plan, free, no card. 25 families total, one
// each, and it stops at 23:59 America/Chicago on December 31, 2026. After
// the season end the account is an ordinary account again. Nothing renews.
export const PLAYTEST_CODE = "FAMILYTEST";
export const PLAYTEST_MAX = 25;
export function chicagoWallMs(year, month, day, hour, minute) {
  const utcGuess = Date.UTC(year, month - 1, day, hour, minute, 0);
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Chicago",
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  });
  const parts = Object.fromEntries(fmt.formatToParts(new Date(utcGuess)).filter((p) => p.type !== "literal").map((p) => [p.type, p.value]));
  const asUtc = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour % 24, +parts.minute, +parts.second);
  return utcGuess - (asUtc - utcGuess);
}
export function playtestExpiresAt() {
  return chicagoWallMs(2026, 12, 31, 23, 59);
}
function playtestKey() {
  return "playtests/" + PLAYTEST_CODE + ".json";
}
function playtestRows(rec) {
  return rec && Array.isArray(rec.redemptions) ? rec.redemptions.filter((row) => row && typeof row === "object") : [];
}
function playtestUsedCount(rec) {
  return playtestRows(rec).filter((row) => !row.voided).length;
}
function normalizePlaytestCode(raw) {
  return String(raw || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
}
const PLAYTEST_MESSAGES = {
  code: "That code is not a playtester code.",
  expired: "That playtester code expired on December 31, 2026.",
  used: "That playtester code has been used 25 times.",
  already: "This account already used a playtester code.",
  consent: "Check the box: you are the parent or guardian and you run this page with your kid.",
  auth: "Verify the parent email first.",
  plan: "This account already has a plan. A playtester code is not needed."
};
async function releasePlaytest(account) {
  if (!account || (!account.playtestCode && !account.email)) return;
  await transaction(async () => {
    const rec = await readJson(playtestKey());
    if (!rec) return;
    const emailHash = sha(canonicalEmail(account.email || "") || account.email || "");
    const rawHash = sha(account.email || "");
    let changed = false;
    for (const row of playtestRows(rec)) {
      if (!row.voided && (row.accountId === account.id || (emailHash && row.emailHash === emailHash) || (rawHash && row.emailHash === rawHash))) {
        row.voided = true;
        row.voidedAt = new Date().toISOString();
        changed = true;
      }
    }
    if (changed) await writeJson(playtestKey(), rec);
  }, { keys: ["playtest:" + PLAYTEST_CODE] });
}
async function redeemPlaytest(account, rawCode, now = Date.now()) {
  const code = normalizePlaytestCode(rawCode);
  if (code !== PLAYTEST_CODE) return { ok: false, error: "code", message: PLAYTEST_MESSAGES.code };
  if (now >= playtestExpiresAt()) return { ok: false, error: "expired", message: PLAYTEST_MESSAGES.expired };
  if (!account || !account.emailVerifiedAt) return { ok: false, error: "auth", message: PLAYTEST_MESSAGES.auth };
  return transaction(async () => {
    const rec = (await readJson(playtestKey())) || { code: PLAYTEST_CODE, redemptions: [] };
    if (!Array.isArray(rec.redemptions)) rec.redemptions = [];
    const fresh = await readJson("accounts/" + account.id + ".json");
    if (!fresh || !fresh.emailVerifiedAt) return { ok: false, error: "auth", message: PLAYTEST_MESSAGES.auth };
    const emailHash = sha(canonicalEmail(fresh.email) || fresh.email);
    const rawHash = sha(fresh.email);
    if (fresh.playtestCode || rec.redemptions.some((row) => row && (row.accountId === fresh.id || row.emailHash === emailHash || row.emailHash === rawHash))) {
      return { ok: false, error: "already", message: PLAYTEST_MESSAGES.already };
    }
    if (comped(fresh) || paid(fresh)) return { ok: false, error: "plan", message: PLAYTEST_MESSAGES.plan };
    const used = playtestUsedCount(rec);
    if (used >= PLAYTEST_MAX) return { ok: false, error: "used", message: PLAYTEST_MESSAGES.used };
    rec.code = PLAYTEST_CODE;
    rec.redemptions.push({ accountId: fresh.id, emailHash, at: new Date(now).toISOString() });
    await writeJson(playtestKey(), rec);
    grantPlan(fresh, "season");
    fresh.payMode = "playtest";
    markPlanConsent(fresh, "");
    fresh.playtestCode = PLAYTEST_CODE;
    fresh.playtestAt = new Date(now).toISOString();
    await saveAccount(fresh);
    await trackPlan(fresh);
    const ends = niceDate(fresh.paidUntil);
    return {
      ok: true,
      used: used + 1,
      max: PLAYTEST_MAX,
      plan: fresh.plan,
      planName: fresh.planName,
      paidUntil: fresh.paidUntil,
      endsLabel: ends,
      message: "The season plan is on, free, through " + ends + ". Nothing was charged. It does not renew on its own. After that date this is a normal account."
    };
  }, { keys: ["playtest:" + PLAYTEST_CODE, "account:" + account.id] });
}

// Undo one payment: used when it is refunded or disputed. If it was the most
// recent payment the account goes back to exactly how it was before it (a
// trial that still had time resumes; a lapsed plan is lapsed again). If a
// later payment sits on top of it, only the time it added is taken off.
// Returns false when there is nothing to undo (unknown or already undone).
async function revokeReceipt(account, receiptId, reason, origin) {
  const list = Array.isArray(account.receipts) ? account.receipts : [];
  const item = list.find((r) => r && r.id === receiptId);
  if (!item || item.refundedAt) return false;
  const live = list.filter((r) => r && !r.refundedAt);
  if (live[live.length - 1] === item) {
    const prev = item.prev || {};
    account.paidUntil = prev.paidUntil || null;
    account.plan = prev.plan || null;
    account.planName = prev.planName || null;
  } else if (Number(item.addedMs) > 0 && account.paidUntil) {
    account.paidUntil = new Date(Date.parse(account.paidUntil) - Number(item.addedMs)).toISOString();
  }
  item.refundedAt = new Date().toISOString();
  item.refundReason = reason === "dispute" ? "dispute" : "refund";
  const stored = await readJson("receipts/" + item.id + ".json");
  if (stored) await writeJson("receipts/" + item.id + ".json", { ...stored, refundedAt: item.refundedAt, refundReason: item.refundReason });
  await saveAccount(account);
  const link = accountUrl(origin);
  const state = paid(account) ? "Your page stays on through " + niceDate(account.paidUntil) + "." : "The page now shows a taking-a-break note unless your free trial still has time. Nothing is deleted, and you can pick a plan again any time.";
  const lead = reason === "dispute"
    ? "A payment for your Hustle Builder plan was disputed with the card company, so the plan it paid for has ended."
    : "We refunded " + (item.amountLabel || "your payment") + " for " + (item.planName || "your plan") + ". It can take 5 to 10 business days to show on your card. The plan it paid for has ended.";
  await sendOnce("sentmail/refund-" + item.id, {
    to: account.email,
    replyTo: supportReply() || SUPPORT_EMAIL,
    subject: reason === "dispute" ? "Your Hustle Builder plan has ended" : "Your Hustle Builder refund",
    text: lead + "\n\n" + state + "\n\nYour account:\n" + link + "\n",
    html: "<div style=\"font:18px/1.5 system-ui,sans-serif;color:#1d2226\"><p>" + mailEscape(lead) + "</p><p>" + mailEscape(state) + "</p><p><a href=\"" + mailEscape(link) + "\">Your account</a></p></div>"
  });
  return true;
}

// The Stripe payment behind a receipt. New receipts carry it; for a payment
// taken before receipts did, the most recent one can still be found through
// the checkout session the account remembers.
async function receiptPaymentIntent(account, item) {
  if (/^pi_[A-Za-z0-9_]+$/.test(String(item.paymentIntent || ""))) return item.paymentIntent;
  const sessionId = item.sessionId || (item.id === "stripe-" + String(account.lastPaidSessionId || "").toLowerCase().replace(/[^a-z0-9-]+/g, "-").slice(0, 60) ? account.lastPaidSessionId : "");
  if (!/^cs_[A-Za-z0-9_]+$/.test(String(sessionId || "")) || !process.env.STRIPE_SECRET_KEY) return "";
  try {
    const r = await stripeFetch("https://api.stripe.com/v1/checkout/sessions/" + encodeURIComponent(sessionId), { headers: { Authorization: "Bearer " + process.env.STRIPE_SECRET_KEY }, signal: AbortSignal.timeout(8000) });
    if (!r.ok) return "";
    const pi = String((await r.json()).payment_intent || "");
    return /^pi_[A-Za-z0-9_]+$/.test(pi) ? pi : "";
  } catch (e) { if (isStripeDefer(e)) throw e; return ""; }
}

async function addReceipt(account, origin, { id, plan, planName, amountLabel, end, stripeUrl, extra }) {
  id = String(id || "").toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "").slice(0, 80);
  if (!id) return;
  account.receipts = Array.isArray(account.receipts) ? account.receipts : [];
  if (account.receipts.some((item) => item.id === id)) return;
  const url = stripeUrl || ((origin || "") + "/api/receipt/" + id);
  const rec = {
    id, plan, planName: planName || plan, amountLabel,
    at: new Date().toISOString(),
    endLabel: end ? niceDate(end) : "",
    url,
    ...(extra || {})
  };
  account.receipts.push(rec);
  await writeJson("receipts/" + id + ".json", { ...rec, accountId: account.id });
}

// Turn one paid Stripe Checkout session into plan time. Used by the signed
// webhook and by the parent's own return from Stripe (the session is then
// fetched from Stripe with the secret key, so it is just as trustworthy) —
// whichever arrives first does the work and the payments ledger makes the
// other a no-op. Returns "" when applied, or the reason it was refused.
const receiptIdFor = (sessionId) => "stripe-" + String(sessionId).toLowerCase().replace(/[^a-z0-9-]+/g, "-").slice(0, 60);
async function fulfillPaidSession(account, session, origin, eventId) {
  const meta = session.metadata || {};
  const plan = Object.hasOwn(PLANS, meta.plan) ? PLANS[meta.plan] : null;
  if (meta.purpose === "parent_verification") return "payment";
  if (session.payment_status !== "paid") return "unpaid";
  if (!plan || session.amount_total !== plan.amount || session.currency !== "usd") return "payment";
  if (meta.accountId !== account.id) return "session";
  // A parent can open a second checkout before paying the first. The paid
  // session is identified by its own id in the ledger, not by whichever
  // session happens to be open now. A 50¢ check cannot match a plan amount.
  const ledgerKey = "payments/" + sha(session.id) + ".json";
  if (await readJson(ledgerKey)) return "";
  const change = grantPlan(account, plan.id);
  const paymentIntent = paymentIntentId(session);
  markPlanConsent(account, paymentIntent);
  account.payMode = "stripe";
  account.lastPaidSessionId = session.id;
  if (account.checkoutSessionId === session.id) {
    account.checkoutPendingAt = "";
    account.checkoutSessionId = ""; account.checkoutUrl = ""; account.checkoutPlan = "";
    account.checkoutGeneration = (account.checkoutGeneration || 0) + 1;
  }
  const pageSlug = /^[a-z0-9][a-z0-9-]{1,40}$/.test(String(meta.slug || "")) ? String(meta.slug) : "";
  await addReceipt(account, origin, { id: receiptIdFor(session.id), plan: plan.id, planName: account.planName, amountLabel: plan.label, end: account.paidUntil, stripeUrl: "", extra: { ...change, sessionId: session.id, ...(pageSlug ? { slug: pageSlug } : {}), ...(paymentIntent ? { paymentIntent } : {}) } });
  if (paymentIntent) await writeJson("payintents/" + paymentIntent + ".json", { accountId: account.id, receiptId: receiptIdFor(session.id) });
  await sendReceiptNote(account, origin, session.id);
  await saveAccount(account); await trackPlan(account); await releaseHeld(account, origin);
  await noteFunnel("plan_paid");
  await writeJson(ledgerKey, { eventId: eventId || "", sessionId: session.id, processedAt: new Date().toISOString() });
  return "";
}

// Ask Stripe about the account's open checkout session, and finish it here
// if it has been paid. "paid" | "pending" (paid for but not settled yet) |
// "open" (with the session) | "expired" | "none" | "error".
async function checkOpenCheckout(account, origin) {
  if (!account.checkoutSessionId) return { state: "none" };
  if (!process.env.STRIPE_SECRET_KEY) return { state: "error" };
  let session;
  try {
    const r = await stripeFetch("https://api.stripe.com/v1/checkout/sessions/" + encodeURIComponent(account.checkoutSessionId), { headers: { Authorization: "Bearer " + process.env.STRIPE_SECRET_KEY }, signal: AbortSignal.timeout(8000) });
    if (!r.ok) return { state: "error" };
    session = await r.json();
  } catch (e) { if (isStripeDefer(e)) throw e; return { state: "error" }; }
  if (session.status === "complete") {
    if (await readJson("payments/" + sha(session.id) + ".json")) return { state: "paid" };
    const refused = await fulfillPaidSession(account, session, origin, "return");
    return { state: refused ? "pending" : "paid" };
  }
  if (session.status === "open" && session.url) return { state: "open", session };
  if (session.status === "expired") return { state: "expired" };
  return { state: "error" };
}

async function paymentFromStripe(paymentIntent) {
  if (!process.env.STRIPE_SECRET_KEY) return null;
  try {
    const r = await stripeFetch("https://api.stripe.com/v1/checkout/sessions?limit=1&payment_intent=" + encodeURIComponent(paymentIntent), { headers: { Authorization: "Bearer " + process.env.STRIPE_SECRET_KEY }, signal: AbortSignal.timeout(8000) });
    if (!r.ok) return null;
    const session = ((await r.json()).data || [])[0];
    const accountId = session && session.metadata && session.metadata.accountId;
    if (!session || !/^cs_[A-Za-z0-9_]+$/.test(String(session.id || "")) || !/^[a-f0-9]{16}$/.test(String(accountId || ""))) return null;
    if (session.metadata.purpose === "parent_verification") return { accountId, purpose: "parent_verification" };
    return { accountId, receiptId: receiptIdFor(session.id) };
  } catch (e) { if (isStripeDefer(e)) throw e; return null; }
}

function paymentIntentId(session) {
  const raw = session && session.payment_intent;
  const id = raw && typeof raw === "object" ? raw.id : raw;
  return /^pi_[A-Za-z0-9_]+$/.test(String(id || "")) ? String(id) : "";
}

async function fetchCheckoutSession(id) {
  if (!process.env.STRIPE_SECRET_KEY || !/^cs_[A-Za-z0-9_]+$/.test(String(id || ""))) return null;
  try {
    const r = await stripeFetch("https://api.stripe.com/v1/checkout/sessions/" + encodeURIComponent(id), { headers: { Authorization: "Bearer " + process.env.STRIPE_SECRET_KEY }, signal: AbortSignal.timeout(8000) });
    if (!r.ok) return null;
    return await r.json();
  } catch (e) { if (isStripeDefer(e)) throw e; return null; }
}

// Refund the 50¢ parent check. The idempotency key makes the webhook and the
// browser return issue one refund. Test mode never calls Stripe.
async function refundVerificationCharge(paymentIntent) {
  if (!/^pi_[A-Za-z0-9_]+$/.test(String(paymentIntent || ""))) return false;
  if (paywallMode() !== "stripe" || !process.env.STRIPE_SECRET_KEY) return true;
  const params = new URLSearchParams();
  params.set("payment_intent", paymentIntent);
  params.set("reason", "requested_by_customer");
  params.set("metadata[purpose]", "parent_verification");
  try {
    const r = await stripeFetch("https://api.stripe.com/v1/refunds", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + process.env.STRIPE_SECRET_KEY,
        "Content-Type": "application/x-www-form-urlencoded",
        "Idempotency-Key": "hb-verify-refund-" + paymentIntent
      },
      body: params,
      signal: AbortSignal.timeout(8000)
    });
    const data = await r.json().catch(() => ({}));
    if (r.ok) return true;
    return !!(data && data.error && data.error.code === "charge_already_refunded");
  } catch (e) { if (isStripeDefer(e)) throw e; return false; }
}

// Mark the parent verified only after the 50¢ charge is refunded. Stores the
// method, time, payment intent id, and notice version. No card data.
async function completeVerification(account, session) {
  const meta = session.metadata || {};
  if (meta.purpose !== "parent_verification") return "purpose";
  if (session.payment_status !== "paid") return "unpaid";
  if (Number(session.amount_total) !== VERIFY_CENTS || session.currency !== "usd") return "payment";
  if (meta.accountId !== account.id) return "account";
  const pi = paymentIntentId(session);
  if (!pi) return "payment";
  const ledgerKey = "payments/" + sha("verify:" + session.id) + ".json";
  if (await readJson(ledgerKey)) {
    if (consentReady(account)) return "";
  }
  await writeJson("payintents/" + pi + ".json", { accountId: account.id, purpose: "parent_verification" });
  const refunded = await refundVerificationCharge(pi);
  if (!refunded) return "refund";
  const now = new Date().toISOString();
  const firstPass = !(account.consentMethod === "card_charge" && account.consentAt && account.consentRefundedAt) && account.consentMethod !== "plan_payment";
  if (firstPass) {
    account.consentAt = account.consentAt || now;
    account.consentMethod = "card_charge";
    account.consentVersion = String(meta.notice || CONSENT_VERSION);
    account.consentPaymentIntent = pi;
    account.consentRefundedAt = now;
    account.noticeAcceptedAt = account.noticeAcceptedAt || now;
  } else if (account.consentMethod === "card_charge" && !account.consentRefundedAt) {
    account.consentRefundedAt = now;
    account.consentPaymentIntent = account.consentPaymentIntent || pi;
  }
  account.verifySessionId = "";
  account.verifyCheckoutUrl = "";
  if (firstPass) await applyConsentTrial(account, await cardFingerprintFromSession(session));
  await saveAccount(account);
  if (firstPass) await noteFunnel("check_passed");
  await writeJson(ledgerKey, { sessionId: session.id, purpose: "parent_verification", paymentIntent: pi, processedAt: now });
  return "";
}

async function beginCardCheck(account, origin) {
  if (!process.env.STRIPE_SECRET_KEY) return { error: "stripe-key" };
  const providerHeaders = { Authorization: "Bearer " + process.env.STRIPE_SECRET_KEY };
  if (account.verifySessionId) {
    const existing = await fetchCheckoutSession(account.verifySessionId);
    if (!existing) return { error: "stripe" };
    if (existing.status === "complete" && existing.payment_status === "paid") {
      const refused = await completeVerification(account, existing);
      if (refused) return { error: refused };
      return { consent: true };
    }
    if (existing.status === "open" && existing.url) return { url: existing.url, reused: true };
    account.verifyGeneration = (account.verifyGeneration || 0) + 1;
    account.verifySessionId = "";
    account.verifyCheckoutUrl = "";
  }
  const attempt = sha("verify:" + account.id + ":" + (account.verifyGeneration || 0));
  const params = new URLSearchParams();
  params.set("mode", "payment");
  params.set("customer_email", account.email);
  params.set("success_url", origin + "/?consent=paid");
  params.set("cancel_url", origin + "/?consent=cancel");
  params.set("line_items[0][quantity]", "1");
  params.set("line_items[0][price_data][currency]", "usd");
  params.set("line_items[0][price_data][unit_amount]", String(VERIFY_CENTS));
  params.set("line_items[0][price_data][product_data][name]", "Hustle Builder parent verification: $0.50 card charge, then a refund");
  params.set("metadata[accountId]", account.id);
  params.set("metadata[purpose]", "parent_verification");
  params.set("metadata[notice]", CONSENT_VERSION);
  params.set("payment_intent_data[receipt_email]", account.email);
  params.set("payment_intent_data[description]", "Hustle Builder parent verification: $0.50 card charge, then a refund");
  params.set("payment_intent_data[statement_descriptor_suffix]", STATEMENT_SUFFIX);
  params.set("payment_intent_data[metadata][purpose]", "parent_verification");
  params.set("payment_intent_data[metadata][accountId]", account.id);
  params.set("payment_intent_data[metadata][notice]", CONSENT_VERSION);
  let response, data;
  try {
    response = await stripeFetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: { ...providerHeaders, "Content-Type": "application/x-www-form-urlencoded", "Idempotency-Key": "hb-verify-" + attempt },
      body: params,
      signal: AbortSignal.timeout(8000)
    });
    data = await response.json();
  } catch (e) {
    if (isStripeDefer(e)) throw e;
    await saveAccount(account);
    return { error: "stripe" };
  }
  if (!response.ok || !data.url || !data.id) {
    await saveAccount(account);
    return { error: "stripe" };
  }
  account.verifySessionId = data.id;
  account.verifyCheckoutUrl = data.url;
  await saveAccount(account);
  return { url: data.url };
}

async function ensureRenew(account) {
  if (!account.renewToken) account.renewToken = rand(16);
  await (await store()).put("renew/" + account.renewToken, account.id);
}

async function releaseHeld(account, origin) {
  const rows = await loadRequests(account.id);
  let changed = false;
  for (const row of rows) {
    if (row.status !== "held") continue;
    changed = true;
    await ensureBookingLink(row,account);
    const heldFeed = await ensurePageFeed(account, row.slug);
    await savePublicEvent(row, account, origin);
    const mailed = await sendMail(parentBookingMail(row, origin, account, heldFeed.token));
    if(mailed.ok)row.status="new";
    if (mailed.ok && row.calJob) {
      if (row.slug && !row.calJob.slug) row.calJob.slug = row.slug;
      const jobs = await loadJobs(account.id, tzOf(account));
      jobs.push(row.calJob);
      await saveJobs(account.id, jobs, tzOf(account));
      row.calJob = null;
    }
    const reply = emailOk(row.replyTo || (row.fields && row.fields.contact));
    if (mailed.ok && reply) {
      await notifyNeighbor({ origin, reply, fields: row.fields || {}, account, requestId: row.id, slug: row.slug, event: row.publicEvent, venmo: venmoBits(account, row, { afterJob: true }) });
    }
  }
  if (changed) await saveRequests(account.id, rows);
}

function mailButton(href, label, wide) {
  if (!href) return "";
  const box = wide
    ? "display:block;width:100%;max-width:100%;box-sizing:border-box;margin:16px 0;padding:16px;min-height:48px;background:#173d2d;color:#ffffff;text-align:center;text-decoration:none;font-weight:800;font-size:18px;line-height:1.2;border-radius:10px"
    : "display:block;max-width:340px;box-sizing:border-box;margin:16px 0;padding:14px 16px;min-height:44px;background:#173d2d;color:#ffffff;text-align:center;text-decoration:none;font-weight:800;border-radius:10px";
  return "<a href=\"" + mailEscape(href) + "\" style=\"" + box + "\">" + mailEscape(label) + "</a>";
}
function givenName(value) {
  return (String(value || "").trim().split(/\s+/)[0] || "").slice(0, 40);
}
function priceLabel(value) {
  const raw = String(value == null ? "" : value).replace(/[^0-9.]/g, "");
  const num = Number(raw);
  if (!raw || !Number.isFinite(num) || num <= 0 || num > 999) return "";
  const rounded = Math.round(num * 100) / 100;
  return "$" + (Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2));
}
// One note to the neighbor when the family marks the job done, plus a short
// copy to the parent. The neighbor gets the pay link. A second Done tap
// does not send either again.
async function sendDoneNotice(account, row, origin) {
  const neighbor = contactEmail(row.fields && row.fields.contact);
  if (!neighbor) return true;
  const kid = givenName(row.kid) || "A kid";
  const who = givenName(row.firstName) || "your neighbor";
  const job = String(row.service || "the job").replace(/\s+/g, " ").trim();
  const when = String(row.when || "").replace(/\s+/g, " ").trim();
  const price = priceLabel(agreedPrice(row));
  const note = venmoNote({ kid: givenName(row.kid), service: job, when });
  const payUrl = venmoPayUrl(account && account.venmo, { amount: agreedPrice(row), note });
  const page = row.slug ? String(origin || "").replace(/\/$/, "") + "/" + row.slug : "";
  const lead = kid + " finished " + job + (when ? " on " + when : "") + ". Thanks for hiring a kid-owned business!";
  const cash = "Pay " + kid + " in cash or as you arranged.";
  const button = payUrl ? mailButton(payUrl, price ? "Pay " + price + " with Venmo" : "Pay with Venmo", true) : "";
  const text = [lead, price, payUrl ? payUrl : cash, manageBits(row,origin).text, page ? "Book again: " + page : ""].filter(Boolean).join("\n\n");
  const html = "<div style=\"font:18px/1.45 system-ui,sans-serif;color:#1d2226\">"
    + "<p>" + mailEscape(lead) + "</p>"
    + (price ? "<p><b>" + mailEscape(price) + "</b></p>" : "")
    + (payUrl ? button : "<p>" + mailEscape(cash) + "</p>")
    + manageBits(row,origin).html
    + (page ? "<p><a href=\"" + mailEscape(page) + "\">Book again</a></p>" : "")
    + "</div>";
  const sent = await sendMail({
    to: neighbor,
    replyTo: supportReply(),
    subject: kid + " finished " + job,
    text,
    html
  });
  if (!sent.ok) return false;
  const parentTo = String(account && account.email || "").trim();
  if (parentTo && parentTo.toLowerCase() !== neighbor) {
    const family = "We let " + who + " know the job's done" + (payUrl ? " and sent the pay link." : ".");
    await sendMail({
      to: parentTo,
      replyTo: supportReply(),
      forParent: true,
      origin,
      subject: "Job done: " + job,
      text: family,
      html: "<p style=\"font:18px/1.45 system-ui,sans-serif\">" + mailEscape(family) + "</p>"
    });
  }
  return true;
}
function calendarPitch(origin, token) {
  if (!token) return { text: "", html: "" };
  const links = feedLinks(origin, token);
  return {
    text: "Subscribe once. New and confirmed bookings show up on their own.\nSubscribe in Google Calendar:\n" + links.calGoogle + "\nSubscribe in Apple Calendar:\n" + links.calSubscribe + "\n",
    html: "<p style=\"font:18px/1.45 system-ui,sans-serif\">Subscribe once. New and confirmed bookings show up on their own.</p>"
      + mailButton(links.calGoogle, "Subscribe in Google Calendar")
      + mailButton(links.calSubscribe, "Subscribe in Apple Calendar")
  };
}
function eventMailBits(origin, event) {
  if (!event || !event.token || !event.start) return { text: "", html: "" };
  if(event.manageUrl)return {text:(event.confirmed?"This job is confirmed.":"Nothing is booked yet. The title says (requested) until the family confirms.")+"\nManage booking & calendar: "+event.manageUrl+"\n",html:'<p>'+(event.confirmed?"This job is confirmed.":"Nothing is booked yet. The family will confirm.")+'</p>'+mailButton(event.manageUrl,"View booking & calendar")};
  const apple = String(origin || "").replace(/\/$/, "") + "/api/event/" + event.token + ".ics";
  const google = gcalTemplate({
    start: event.start,
    title: event.summary,
    details: event.details,
    location: event.location
  }, event.tz);
  const note = event.confirmed
    ? "This job is confirmed."
    : "Nothing is booked yet. The title says (requested) until the family confirms.";
  return {
    text: note + "\nAdd to Google Calendar:\n" + google + "\nAdd to Apple Calendar:\n" + apple + "\n",
    html: "<p style=\"font:18px/1.45 system-ui,sans-serif\">" + mailEscape(note) + "</p>"
      + mailButton(google, "Add to Google Calendar")
      + mailButton(apple, "Add to Apple Calendar")
  };
}
async function savePublicEvent(row, account, origin=process.env.PUBLIC_ORIGIN) {
  if (!row || row.eventToken) return;
  const start = (row.invite && row.invite.start) || (row.calJob && row.calJob.start) || "";
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(start)) return;
  const token = rand(18);
  const kid = String((row.calJob && row.calJob.kid) || "").trim();
  const customer = firstName(row.firstName || (row.fields && row.fields.name) || "");
  const rec = {
    token,
    id: calendarRequestId(row) || ("b" + rand(8)),
    start,
    tz: (row.invite && row.invite.tz) || tzOf(account),
    summary: eventTitle(kid, row.service || "Job", customer, false),
    location: publicText((row.fields && row.fields.address) || ""),
    details: "Requested. Not confirmed yet.",
    confirmed: row.status === "confirmed",
    manageUrl: row.cancelToken ? bookingUrl(row, origin) : "",
    sequence: Number(row.invite?.sequence || 0),
    createdAt: new Date().toISOString()
  };
  if(rec.manageUrl)rec.details += "\nManage booking: " + rec.manageUrl;
  rec.expiresAt=Math.max(bookingExpiry(rec,60),bookingExpiry(row,60));
  await writeJson("events/" + token + ".json", rec);
  row.eventToken = token;
  row.publicEvent = rec;
}
// Cancel removes the public file immediately. Housekeeping also removes
// files with their request, or at most 60 days after the scheduled work.
async function dropPublicEvent(row) {
  if (!row || !row.eventToken) return;
  const token = String(row.eventToken).toLowerCase();
  if (/^[a-f0-9]{32,80}$/.test(token)) await (await store()).del("events/" + token + ".json");
  row.eventToken = "";
  row.publicEvent = null;
}
function bookingIdentity(row) {
  const name=[row.kid,row.business].filter(Boolean).join(" · ")||row.slug||"";
  return name?"Business: "+name:"";
}
function parentBookingMail(row, origin, account, token) {
  const fields = row.fields || {};
  const action = (origin || "") + "/api/job/" + row.actionToken;
  const pitch = calendarPitch(origin, token || (account && account.calToken));
  const identity = bookingIdentity(row);
  const petExtras = [
    fields.petKind ? "Pet: " + fields.petKind : "",
    fields.petCount ? "How many: " + fields.petCount : "",
    fields.petNames ? "Pet names: " + fields.petNames : "",
    fields.petSize ? "Pet size: " + fields.petSize : "",
    fields.dayPart ? "Time of day: " + fields.dayPart : "",
    fields.awayFrom && fields.awayTo ? "Away dates: " + fields.awayFrom + " to " + fields.awayTo : "",
    fields.access ? "Home access: " + fields.access : ""
  ].filter(Boolean);
  const text = [
    "New booking request. Nothing is booked until you reply to the customer.",
    identity,
    "Mark it confirmed or done: " + action,
    "",
    "Name: " + (fields.name || row.firstName),
    "Reach them at: " + (fields.contact || ""),
    "Job: " + (fields.service || row.service),
    "When: " + (fields.when || row.when),
    fields.size ? "Size: " + fields.size : "",
    fields.freq ? "How often: " + fields.freq : "",
    "Address: " + (fields.address || ""),
    ...petExtras,
    "Note: " + (fields.note || "none"),
    "",
    eventMailBits(origin, row.publicEvent?{...row.publicEvent,manageUrl:action}:null).text,
    pitch.text
  ].filter((line, i, arr) => line !== "" || (i > 0 && arr[i - 1] !== "")).join("\n");
  const htmlMail = "<div style=\"font:18px/1.45 system-ui,sans-serif\">"
    + "<p>New booking request. Nothing is booked until you reply to the customer.</p>"
    + (identity ? "<p>" + mailEscape(identity) + "</p>" : "")
    + "<p><a href=\"" + mailEscape(action) + "\">Mark confirmed or done</a></p>"
    + "<p>Name: " + mailEscape(fields.name || row.firstName) + "<br>Reach them at: " + mailEscape(fields.contact || "")
    + "<br>Job: " + mailEscape(fields.service || row.service) + "<br>When: " + mailEscape(fields.when || row.when)
    + "<br>Size: " + mailEscape(fields.size || "not sure") + "<br>How often: " + mailEscape(fields.freq || "not specified")
    + "<br>Address: " + mailEscape(fields.address || "")
    + (petExtras.length ? "<br>" + petExtras.map(mailEscape).join("<br>") : "")
    + (fields.note ? "<br>Note: " + mailEscape(fields.note) : "") + "</p>"
    + eventMailBits(origin, row.publicEvent?{...row.publicEvent,manageUrl:action}:null).html
    + pitch.html + "</div>";
  return {
    to: row.parentEmail,
    replyTo: row.replyTo || supportReply(),
    subject: "Booking request: " + (row.service || fields.service || "a job"),
    text,
    html: htmlMail,
    ics: row.ics || "",
    forParent: true,
    origin
  };
}

function allowOrigin(originHeader) {
  const origin = String(originHeader || "");
  if (!origin) return "*";
  let host = "";
  try { host = new URL(origin).hostname; } catch { return ""; }
  const list = String(process.env.ALLOWED_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean);
  if (list.includes(origin)) return origin;
  if (host === "localhost" || host === "127.0.0.1") return origin;
  const pub = String(process.env.PUBLIC_ORIGIN || "");
  if (pub && origin === pub.replace(/\/$/, "")) return origin;
  return "";
}

function withCors(result, reqOrigin) {
  const allow = allowOrigin(reqOrigin);
  const headers = { ...result.headers };
  if (allow) {
    headers["access-control-allow-origin"] = allow;
    headers["access-control-allow-headers"] = "content-type, authorization, x-admin-secret, x-hb-kid-edit, x-hb-tab";
    headers["access-control-allow-methods"] = "GET, POST, DELETE, OPTIONS";
    const prevVary = String(headers.vary || headers.Vary || "");
    delete headers.Vary;
    headers.vary = prevVary ? (/\borigin\b/i.test(prevVary) ? prevVary : prevVary + ", Origin") : "Origin";
  }
  return { ...result, headers };
}

function supportReply() {
  const e = String(process.env.REPLY_TO || "").trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) ? e : "";
}

function accountUrl(origin) {
  return (origin || "") + "/?account=1";
}

async function sendOnce(flag, message) {
  if (await (await store()).get(flag)) return { ok: true, skipped: true };
  const mailed = await sendMail(message);
  if (mailed.ok) await (await store()).put(flag, String(Date.now()));
  return mailed;
}

// One "live" note per page, tracked as a set (liveMailedSlugs, with the
// legacy single liveMailed folded in) so a family's second page gets its
// own note and republishing either page never re-sends. kind picks the
// wording: "added" for a further page joining the family plan, "renamed"
// when the primary address moved, "" for the first page.
async function sendLiveNote(account, origin, slug, kind = "", draftCode = "") {
  const mailed = new Set(Array.isArray(account.liveMailedSlugs) ? account.liveMailedSlugs : []);
  if (account.liveMailed) mailed.add(account.liveMailed);
  if (mailed.has(slug)) return;
  const url = (origin || "") + "/" + slug;
  const qr = (origin || "") + "/api/qr/" + slug + ".png";
  const accountLink = accountUrl(origin);
  let builderLink = accountLink;
  const code = String(draftCode || "").trim().toLowerCase();
  if (/^[a-z0-9]{8}$/.test(code)) {
    const rec = await readJson("drafts/" + code + ".json");
    const meta = await readJson("pages/" + slug + ".json");
    const draft = rec && rec.draft;
    const names = meta && meta.names;
    const fresh = rec && await draftFresh(code, rec);
    // Never use the account's most recent draft here: it may be a sibling's.
    // An expired, foreign, or mismatched draft falls back to the parent account.
    if (fresh && draftOwnedBy(rec, account, code) && draft && names
        && firstName(draft.first) === firstName(names.first)
        && (!String(draft.bizName || "").trim() || String(draft.bizName).trim() === names.biz)) {
      builderLink = (origin || "") + "/?draft=" + code;
    }
  }
  const flyerHint = builderLink === accountLink
    ? "Choose this child’s saved page, then open Flyers."
    : "Open Flyers after this child’s page loads.";
  const renamed = kind === "renamed";
  const added = kind === "added";
  const subject = renamed ? "Your new web address is live" : added ? "Your new page is live" : "Your page is live";
  const lead = renamed ? "Your new web address is live." : added ? "Your new page is live." : "Your page is live.";
  const liveFeed = await ensurePageFeed(account, slug);
  const links = feedLinks(origin, liveFeed.token);
  const sent = await sendOnce("sentmail/live-" + account.id + "-" + slug, {
    to: account.email,
    replyTo: supportReply(),
    subject,
    text: lead + "\n\n" + url + "\n\nNext:\n1. Print a flyer in the app:\n" + builderLink + "\n" + flyerHint + " The QR code is on the flyer and in this email.\n2. Share the link with neighbors:\n" + url + "\n\nSubscribe once. New and confirmed bookings show up on their own.\nSubscribe in Google Calendar:\n" + links.calGoogle + "\nSubscribe in Apple Calendar:\n" + links.calSubscribe + "\n\nQR code: " + qr + "\n\nYour account:\n" + accountLink + "\n",
    html: "<div style=\"font:18px/1.5 system-ui,sans-serif;color:#1d2226\"><p><b>" + lead + "</b></p><p><a href=\"" + mailEscape(url) + "\">" + mailEscape(url) + "</a></p><p><img src=\"" + mailEscape(qr) + "\" alt=\"QR code for the page\" width=\"220\" height=\"220\"></p><p>Next:</p><ol><li><a href=\"" + mailEscape(builderLink) + "\">Print a flyer in the app</a>. " + mailEscape(flyerHint) + "</li><li><a href=\"" + mailEscape(url) + "\">Share the link with neighbors</a>.</li></ol><p>Subscribe once. New and confirmed bookings show up on their own.</p>" + mailButton(links.calGoogle, "Subscribe in Google Calendar") + mailButton(links.calSubscribe, "Subscribe in Apple Calendar") + "<p><a href=\"" + mailEscape(accountLink) + "\">Your account</a></p></div>"
  });
  if (sent.ok) {
    mailed.add(slug);
    account.liveMailedSlugs = [...mailed];
    account.liveMailed = slug;
  }
}

async function sendReceiptNote(account, origin, eventId) {
  const plan = PLANS[account.plan] || PLANS.season;
  const end = niceDate(account.paidUntil);
  const flag = "sentmail/receipt-" + String(eventId || ("local-" + account.id + "-" + (account.plan || "plan")));
  const link = accountUrl(origin);
  await sendOnce(flag, {
    to: account.email,
    replyTo: supportReply(),
    subject: "Your Hustle Builder receipt",
    text: "Thanks. We got your payment.\n\n" + (account.planName || "Plan") + "\n" + plan.label + "\nThrough " + end + ".\n\nThis is a one-time payment. It does not renew on its own. Not happy? Email " + SUPPORT_EMAIL + " within " + REFUND_DAYS + " days for a full refund.\n\nYour account:\n" + link + "\n",
    html: "<div style=\"font:18px/1.5 system-ui,sans-serif;color:#1d2226\"><p>Thanks. We got your payment.</p><p><b>" + mailEscape(account.planName || "Plan") + "</b><br>" + mailEscape(plan.label) + "<br>Through " + mailEscape(end) + ".</p><p>This is a one-time payment. It does not renew on its own. Not happy? Email " + SUPPORT_EMAIL + " within " + REFUND_DAYS + " days for a full refund.</p><p><a href=\"" + mailEscape(link) + "\">Your account</a></p></div>"
  });
}

async function sendMail({ to, subject, text, html: htmlBody, ics, replyTo, forParent, origin, ownerId, expiresAt }) {
  let bodyText = String(text || "");
  let markup = htmlBody ? String(htmlBody) : "";
  if (forParent) {
    // Every parent email ends with the way back in, plus the short address
    // a parent can remember or type on another phone.
    const link = accountUrl(origin);
    const short = ((origin || "") + "/account").replace(/^https?:\/\//, "");
    bodyText += "\n\nYour parent account:\n" + link + "\nOn any phone or computer, go to " + short + " and sign in with this email.";
    if (markup) markup += "<p style=\"font:18px/1.45 system-ui,sans-serif\"><a href=\"" + mailEscape(link) + "\">Your parent account</a><br><span style=\"font-size:15px;color:#5a6672\">On any phone or computer, go to " + mailEscape(short) + " and sign in with this email.</span></p>";
  }
  const clean = bodyText.slice(0, 8000);
  const sub = String(subject || "").replace(/[\r\n]+/g, " ").slice(0, 140);
  const icsText = ics ? String(ics).slice(0, 20000) : "";
  markup = markup.slice(0, 20000);
  const reply = String(replyTo || "").trim();
  return queueMail({to,subject:sub,text:clean,html:markup,ics:icsText,replyTo:reply,ownerId:ownerId||'',expiresAt:expiresAt||null});
}

export const LEGAL_UPDATED = "November 22, 2026";
// The privacy page changed later than the others: it now covers neighbor reviews.
export const PRIVACY_UPDATED = "December 22, 2026";
function privacyPage() {
  return shell(200, "Privacy", `<h1>Privacy</h1>
<p>Last updated ${PRIVACY_UPDATED}.</p>
<p>Hustle Builder helps a kid build a page for a small neighborhood business, and lets a parent or guardian put that page online. This page says what we keep, why, and for how long. It is the written retention notice for information collected from a child.</p>

<h2>Who runs this</h2>
<p>Hustle Builder operates this site. Email <a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a> to ask what we hold, to correct it, or to delete it. We do not publish a home address or a personal cell phone.</p>

<h2>The builder, before anything is published</h2>
<p>Until a parent completes verification and consent, your draft stays only in this browser. A kid can send a parent a link that holds the draft. The draft is inside the link itself and does not reach our server. “Ask my parent” sends only the contact information and names needed to request consent, not the business draft. If consent is not completed within seven days, we delete that request information. Cloud drafts become available only after parental consent.</p>

<h2>What we keep for a parent account</h2>
<p>The account belongs to the parent or guardian, not the child. The parent owns it and runs the page. The child can help build the draft. We keep the parent’s email address, the parent verification described below, the page they approved, and the plan and payment status. We use the email to send sign-in codes, booking requests, receipts, and plan reminders. We do not sell it, share it for advertising, or send marketing email.</p>
<p>A kid does not make an account and does not give us an email address.</p>

<h2>How a parent agrees</h2>
<p>Before the first page goes online, a parent reads this notice and makes a $0.50 card payment through Stripe. We request a full refund through Stripe right away, back to the same card. Your bank may take time to show the credit, or the original charge may disappear. Stripe emails a receipt to the parent’s email. This helps us confirm that an adult is approving and managing the child’s page. The free trial stays free. You are never charged automatically.</p>
<p>We store that parent verification happened: the method (a refunded card charge or a plan payment), the time, Stripe’s payment id, and this notice’s version. We do not store the card number, the expiration date, or the security code. A parent who already completed verification does not do it again for another kid’s page or for an update. Buying a plan or using an eligible playtester code also counts, so that parent skips the separate $0.50 charge. Refunding the $0.50 does not take the page down.</p>

<h2>What the public page shows</h2>
<p>The page shows a first name and a town, plus the services, prices, photos, and reviews the family chose to add after a parent agrees. A parent’s email and phone are not on the page. We do not ask for a last name, a school, or a precise location of the child. Neighbors use the booking form. Search engines are asked not to list the page unless the parent turns that on too.</p>
<p>If a parent saves a Venmo username, neighbors can see that username on a Pay with Venmo link. The link can include the child’s first name, the job, and the price. It does not include the parent’s email, the parent’s phone, or the neighbor’s street. Venmo receives that link only when someone taps it. A parent can clear the Venmo name from the account screen.</p>
<p>Each page has a “Report this page” link. If a few people report a page, it is hidden until we check it.</p>

<h2>Booking requests from neighbors</h2>
<p>When a neighbor asks for a job, we keep what they typed: their name, how to reach them, the address, the job, the day and time, and a short note. It goes to the parent by email, to the parent’s private family calendar link, and to the parent’s account. We delete the request about 30 days after the scheduled job, or after it arrives if no job date was supplied. The family calendar drops a job about 30 days after the job date. A public calendar file for that one booking is deleted as soon as the booking is cancelled, and otherwise with its request or at most about 60 days after the scheduled job. A gate code or key note stays in the parent’s email and is not put in the public calendar file. It is not a customer list and we do not use it for anything else.</p>
<p>If the neighbor leaves an email address, we send one note saying the request arrived, with a link to cancel it. That note does not include the parent’s email or phone, and it does not include a gate code or key note.</p>
<p>The kid’s “My jobs” list shows the job, the day and time, the neighbor’s first name, and a status. It does not show the neighbor’s email, phone, or street unless the parent turns street sharing on, and even then it shows the street name without the house number.</p>
<p>A parent can send an itemized quote with the work, equipment arrangements, and final price. We keep the current quote, its acceptance, and any previous accepted quote with that booking until the booking is deleted. Private questions and replies use a link that opens only that request. Keep these links private. Messages and quote details are not included in the kid’s My jobs list.</p>
<p>A neighbor can also ask the parent a question before booking. We keep their first name, email, question, and replies for about 30 days after the question arrives. This does not create a job or calendar appointment. The parent’s personal email and phone are not shown to the neighbor, and pre-booking conversations are not shown in the kid’s My jobs list.</p>

<h2>Reviews from neighbors</h2>
<p>If a neighbor leaves a review, we keep their first name, stars, and words until the parent deletes the review or the account. Only the parent decides whether it appears on the page.</p>

<h2>My Business Gear and earned progress</h2>
<p>We keep each published business’s name and design settings, the count of jobs a parent marked complete, and scrambled identifiers that prevent the same job counting twice. This progress stays with the parent account when old booking details are deleted. It does not contain customer names, contact details, addresses, or notes. Deleting the account deletes this progress and design record. A parent can choose to receive a one-time email when a business earns its three-job Operator milestone; this is off until the parent turns it on.</p>
<p>Design downloads are free. Creating a design does not order physical goods or share information with a printer. Any optional physical purchase is a separate choice made by the parent.</p>

<h2>Drafts and “ask my parent” links</h2>
<p>After a parent has verified their email and agreed, a draft can be saved on our server so the same page opens on another device. The draft code is the key, so keep it private. We delete a draft about 90 days after its last save, or when the parent deletes the account. The draft behind a published page is kept while that page exists, so the family can still edit it and print its flyers. Before that agreement, the draft stays in the browser. An “ask my parent” note keeps only the parent’s email, the kid’s first name, and the business name, and we delete it after 7 days if consent is not completed.</p>

<h2>Job log and calendar sync</h2>
<p>The job log in Boss mode stays on the phone or computer, unless a parent is signed in there and “Sync to family calendar” is on. Synced jobs go to the same private calendar link and follow the same 30-day delete.</p>

<h2>Payments</h2>
<p>Payments are handled by Stripe. We never see or store a card number. We keep a record that a plan was paid, the amount, and the date it runs through.</p>

<h2>Page views and abuse limits</h2>
<p>We count how many times a page is opened, as a daily total only. We do not keep who opened it. We also keep a daily total for steps such as a draft started, a parent invited, a page published, and a plan paid. Those totals have no name, email, or address. To stop spam we keep short-lived counters tied to a scrambled form of a visitor’s network address; they cannot be turned back into the address, and the counters are cleared within a few days. A report on a page keeps one such scrambled marker so the same visitor is only counted once. We do not use advertising or tracking cookies. A signed-in parent gets one cookie that keeps them signed in.</p>

<h2>Who helps us run this</h2>
<p>Vercel hosts the site, Neon stores the database, Resend sends email, and Stripe takes payments. They handle the information above only to provide those services to us. We do not sell personal information, and we do not share it with advertisers or other companies for their own use. There is no separate consent for that kind of sharing because we do not do it.</p>

<h2>Free trial and plans</h2>
<p>${trialBlurb()} One trial belongs to the parent’s email and is shared by every page on that account. It does not start over with a new link. When the trial ends, the public link shows a taking-a-break page. The page and, after consent, the kid’s draft stay saved. New requests are saved and held until a parent picks a plan, and each request is deleted about 30 days after the scheduled job, or after it arrives if no job date was supplied. Plans and prices are on the <a href="/terms">Terms</a> page.</p>

<h2>Taking a page down, or deleting everything</h2>
<p>A parent can pause the page, take it offline, or delete the account from the account screen at any time. Taking a page offline does not delete calendar jobs. Deleting the account removes the email, the consent record, every page on the account, the booking requests, the calendar jobs, the public calendar files, and the calendar link. Two scrambled markers can stay so the free trial cannot be restarted: one for the email, and one for the card if a card was used. Neither marker is the email address or the card number.</p>

<h2>Questions</h2>
<p>Email <a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a>. A parent can ask us what we hold for their account or ask us to delete it.</p>
<p><a href="/security">Security program</a> · <a href="/retention">Retention policy</a></p>`, { wide: true });
}

function termsPage() {
  return shell(200, "Terms", `<h1>Terms of use</h1>
<p>Last updated ${LEGAL_UPDATED}.</p>
<p>These terms cover the Hustle Builder app and the pages it hosts at hustlebuilder.org. By publishing a page or buying a plan you agree to them.</p>

<h2>Who can use it</h2>
<p>A parent or guardian owns the account and runs the page. A child can help build the draft. Only a parent or guardian who is an adult can open an account, publish a page, or buy a plan. The parent is responsible for the page, for every job the child takes, and for the child’s safety on those jobs.</p>

<h2>What Hustle Builder does, and does not do</h2>
<p>We host the page and pass booking requests to the parent. A booking request is only a request: nothing is booked until the parent replies to the neighbor. We are not part of any job, we do not check who neighbors are, we do not supervise work, and we do not handle money between a family and a neighbor.</p>
<p>Payments for jobs go directly between neighbors and the family. Hustle Builder doesn't collect, hold, or guarantee job payments.</p>

<h2>Free trial</h2>
<p>${trialBlurb()} There is one trial per parent email, shared by every page on that account.</p>

<h2>Parent verification</h2>
<p>Before the first page goes online, a parent makes a $0.50 card payment through Stripe. We request a full refund through Stripe right away, back to the same card. Your bank may take time to show the credit, or the original charge may disappear. Stripe emails a receipt to that parent. This helps us confirm that an adult is approving and managing the child’s page. The trial stays free. You are never charged automatically. We keep the method, the time, Stripe’s payment id, and the notice version. We do not keep the card number. A parent who already completed verification, buys a plan, or uses an eligible playtester code does not pay the separate $0.50 charge. Refunding the $0.50 does not take the page down. A refund of a plan is different and is described under Refunds.</p>

<h2>Plans and payment</h2>
<p>A season plan is ${PLANS.season.label}. It covers the page through the end of the current season: August 31 for summer, March 31 for winter. If fewer than ${SEASON_MIN_DAYS} days are left in a season, the plan runs through the end of the next one instead. A year plan is ${PLANS.year.label} and covers 365 days. The end date is shown before you pay.</p>
<p>Each plan is a one-time payment handled by Stripe. <b>Plans do not renew on their own and we do not keep a card on file.</b> We email the parent before a plan ends. After the end date the page stays up for ${GRACE_DAYS} more days, then shows a taking-a-break page until a new plan is bought. One plan covers every page on the family’s account.</p>
<h2>Refunds</h2>
<p>If you are not happy, email <a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a> within ${REFUND_DAYS} days of a payment and we will refund it in full to the card you paid with. You do not need to give a reason. A refund ends the plan that payment bought: the page goes back to how it was before the payment, and nothing is deleted. After ${REFUND_DAYS} days, payments are not refunded except where the law requires it.</p>

<h2>What can go on a page</h2>
<p>Keep pages about the kid’s business. Use a first name only. Do not post a last name, school, home address, or anyone else’s personal information, and only post photos and reviews you have permission to share. No rude, hateful, or unsafe content. We may hide or remove a page, or close an account, that breaks these rules or is reported.</p>

<h2>Your content</h2>
<p>The words and photos a family adds stay theirs. Publishing gives us permission to store and show them on the page until it is taken offline or the account is deleted.</p>

<h2>Our intellectual property and prohibited use</h2>
<p>© 2026 Hustle Builder. All rights reserved. The Hustle Builder software, source code, page layouts, visual artwork, logos, flyer and poster templates, and playbook scripts belong to Hustle Builder and are protected by United States copyright and trademark law. We grant parents and families a limited, personal, non-transferable license to use Hustle Builder solely to build and run their own children’s neighborhood businesses.</p>
<p>You may not copy, scrape, crawl, bulk-download, reverse engineer, decompile, resell, or create a competing service from any part of Hustle Builder. You may not feed our code, artwork, templates, layouts, or copy into artificial intelligence or machine-learning training datasets, automated site-cloning tools, or data-mining pipelines. We may block access or close accounts that violate these rules without notice.</p>

<h2>Ending</h2>
<p>A parent can take a page offline or delete the account at any time from the account screen. Deleting the account removes the data described in the <a href="/privacy">Privacy</a> notice.</p>

<h2>No guarantees</h2>
<p>We work to keep pages and booking emails running, but the service is provided as it is. Email can be delayed or land in spam, and a page can be briefly unavailable, so do not rely on Hustle Builder alone for anything urgent. Hustle Builder does not give legal, tax, or safety advice; local rules about kids working, permits, and taxes are the family’s to check.</p>

<h2>Governing law</h2>
<p>These terms are governed by the laws of the State of Nebraska, without regard to conflict-of-law rules. Any dispute arising from these terms or Hustle Builder will be handled in the state or federal courts located in Lancaster County, Nebraska.</p>

<h2>Changes</h2>
<p>If these terms change, we will update the date above. Using the service after a change means you accept the new terms.</p>

<h2>Contact</h2>
<p><a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a></p>`, { wide: true });
}

function securityPage() {
  return shell(200, "Security", `<h1>Security program</h1>
<p>Last updated ${LEGAL_UPDATED}.</p>
<p>Hustle Builder keeps a written security program for information collected from a child. The operator of Hustle Builder coordinates it and reviews it at least once a year, or after a change that affects that information. Questions: <a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a>. We do not publish a home address or a personal cell phone.</p>
<h2>What we protect</h2>
<p>After a parent agrees, the server can hold a child’s first name, town, business description, services, prices, and the photos or reviews the parent publishes, plus a Venmo username if the parent saves one. Before that agreement, the draft stays in the browser.</p>
<p>For the parent we also store the email address, the consent record, the plan status, and booking requests from neighbors.</p>
<h2>Safeguards</h2>
<ul>
<li>The parent session is an HttpOnly cookie. The admin cookie is HttpOnly and SameSite=Strict.</li>
<li>Publishing, cloud drafts, and account deletion require a verified parent. Publish also requires parent verification through a refunded $0.50 card charge or a paid plan.</li>
<li>Public pages are stripped of a parent email and phone, including HTML entities and JavaScript escapes. A page is not listed in search unless the parent turns that on.</li>
<li>A public calendar file leaves out a gate code or key note, and is deleted when the booking is cancelled.</li>
<li>Booking and account links use long random tokens. There is no directory of families.</li>
<li>Stripe handles card numbers. We store a payment id and, to stop a second free trial, a card fingerprint. We do not store the card number, the expiration date, or the security code.</li>
<li>The database password stays in the host’s environment, not in the public site.</li>
<li>The home page and published pages send a content security policy. A published page cannot load an outside script.</li>
<li>Stripe webhooks are checked with a signature. A paid plan is recorded once per checkout.</li>
</ul>
<h2>Reviewed each year</h2>
<ul>
<li>A stolen parent session cookie.</li>
<li>A leaked calendar or booking token.</li>
<li>An incident at a company that hosts, stores, emails, or takes payments for us.</li>
<li>A parent publishing more than a first name and a town, such as a photo or a school.</li>
</ul>
<h2>Companies that help</h2>
<p>Vercel hosts the site, Neon stores the database, Resend sends email, and Stripe takes payments. They handle information only to provide those services. See also the <a href="/privacy">Privacy</a> notice and the <a href="/retention">retention policy</a>.</p>`, { wide: true });
}

function retentionPage() {
  return shell(200, "Retention", `<h1>Retention policy</h1>
<p>Last updated ${LEGAL_UPDATED}.</p>
<p>Information from a child is kept only for the purpose it was collected. It is not kept indefinitely. Questions: <a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a>.</p>
<h2>Before a parent agrees</h2>
<p>The draft stays on the device. It is not uploaded. Publish and cloud-draft requests are refused until the parent agrees.</p>
<p>An “ask my parent” note keeps the parent’s email, the child’s first name, and the business name. If the parent does not agree, it is deleted after 7 days.</p>
<h2>After a parent agrees</h2>
<p>The published page stays up until the parent takes it offline or deletes the account. Deleting the account removes the page, the booking requests, the calendar, and the public calendar files.</p>
<p>A booking request is deleted about 30 days after the scheduled job, or after it arrives if no job date was supplied. The family calendar drops a job about 30 days after the job date. A public calendar file for one booking is deleted as soon as the booking is cancelled, and otherwise with its request or at most about 60 days after the scheduled job.</p>
<p>Booking quotes, acceptance records, and private messages are deleted with their booking. A pre-booking question and its replies are deleted about 30 days after the question arrives. Neither creates a permanent customer list.</p>
<p>Business Gear design settings, earned milestones, completed-job counts, and scrambled job identifiers remain while the parent account exists so earned progress survives booking cleanup. They contain no customer contact information and are deleted with the account.</p>
<p>A cloud draft is deleted about 90 days after its last save, or when the account is deleted. The draft behind a published page is kept while that page exists.</p>
<h2>What can remain</h2>
<p>Two scrambled markers can stay after an account is deleted, so the free trial cannot be restarted: one for the email, and one for the card if a card was used. Neither is the email address or the card number.</p>
<p>A flag that we already sent a notice is removed after about 400 days. Page-view totals are daily counts with no name, kept about 35 days. Spam counters are cleared within a few days.</p>
<p>A parent can delete the account in the app, or email <a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a>. See also the <a href="/privacy">Privacy</a> notice and the <a href="/security">security program</a>.</p>`, { wide: true });
}

function missingPage(slug, down) {
  const title = down ? "This page was taken down" : "This page is not up";
  return shell(404, title, `<h1>${title}</h1><p>${down ? "The host removed this page." : "Check the link, or ask them to publish again."}</p>`);
}

function pausePage() {
  return shell(200, "Paused", `<h1>Paused for now</h1>
<p>This page is paused. Nothing new is being scheduled.</p>
<p>If you know the family, ask them when they are working again.</p>`);
}

function breakPage() {
  return shell(200, "Taking a break", `<h1>Taking a break</h1>
<p>This page is resting for now. Bookings are paused, so nothing new is being scheduled.</p>
<p>If you know the family, ask them when they are working again.</p>
<p style="font-size:15px;color:#5a6672">Is this your page? <a href="/?account=1">Open your account</a> to bring it back.</p>`);
}

function finishedPage(message) {
  return shell(404, "This link is finished", `<h1>This link is finished</h1><p>${mailEscape(message)}</p>`);
}

function adminLoginPage(status, note) {
  return html(status, `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Admin sign in</title></head><body>
<main style="max-width:24rem;margin:3rem auto;font:18px/1.5 system-ui,sans-serif;padding:0 1rem">
<h1>Hustle Builder admin</h1>
${note ? `<p><b>${mailEscape(note)}</b></p>` : ""}
<form method="post" action="/admin/login">
<label style="display:block;margin:14px 0">Admin password
<input type="password" name="secret" autocomplete="current-password" required style="display:block;width:100%;margin-top:6px;font:18px system-ui;padding:10px;box-sizing:border-box"></label>
<button type="submit" style="font:18px system-ui;padding:12px 18px">Sign in</button>
</form>
</main></body></html>`);
}

function adminSetupPage() {
  return html(503, `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Admin not set up</title></head><body>
<main style="max-width:24rem;margin:3rem auto;font:18px/1.5 system-ui,sans-serif;padding:0 1rem">
<h1>Admin is not set up</h1>
<p>This server has no ADMIN_SECRET, so the admin view stays closed.</p>
</main></body></html>`);
}

// A site's business name and the kid's first name are not account fields; they
// live in the config the builder embeds in the published page. Read just those
// two fields out of it — never the phone digits or contact email the config
// also carries. Fall back to the share-card title stored on the page record.
// The same pass flags a page still wired to the family's own Google Apps
// Script inbox (the pre-hosting booking path): its embedded config carries an
// inbox object instead of "inbox":null. The published-page CSP now blocks
// those outside calls, so the sheet's busy times and customer photos silently
// fail — the operator needs to spot those pages and reach the family.
// Nothing is stripped server-side, so the marker is read, never rewritten.
const LEGACY_INBOX_MARK = '"inbox":{"url":"https://script.google.com/';
function namesFromHtml(raw) {
  let first = "";
  let biz = "";
  const text = String(raw || "");
  const m = text.match(/window\.__C=(\{.*?\});<\/script>/s);
  if (m) {
    try {
      const cfg = JSON.parse(m[1]);
      first = String(cfg.first || "").slice(0, 40);
      biz = String(cfg.biz || "").slice(0, 80);
    } catch { /* fall through to the card title */ }
  }
  return { first, biz, legacyInbox: text.includes(LEGACY_INBOX_MARK) };
}
// Publishing now saves these three facts on the small page record, so the
// admin view never has to open a page's HTML (up to 2 MB each). Pages
// published before that are read once, when they are shown.
async function siteNames(slug, meta) {
  const known = meta && meta.names && typeof meta.names === "object";
  const found = known
    ? { first: String(meta.names.first || ""), biz: String(meta.names.biz || ""), legacyInbox: !!meta.legacyInbox }
    : namesFromHtml(await (await store()).get("pages/" + slug + ".html"));
  if (!found.biz && meta && meta.card) found.biz = String(meta.card.title || "").slice(0, 80);
  return found;
}
async function entries(prefix, suffix = "") {
  const s = await store();
  if (typeof s.entries === "function") return s.entries(prefix, suffix);
  const out = [];
  for (const key of await s.list(prefix)) if (!suffix || key.endsWith(suffix)) out.push([key, await s.get(key)]);
  return out;
}
const parseOr = (raw, fallback) => { try { const v = JSON.parse(raw); return v == null ? fallback : v; } catch { return fallback; } };

function adminStatus(account, meta, used) {
  if (account && !account.emailVerifiedAt) {
    return { key: "awaiting", label: "Awaiting parent", date: account.createdAt ? "Started " + niceDate(account.createdAt) : "" };
  }
  if (!account) {
    if (meta && meta.status === "review") return { key: "hidden", label: "Hidden (reports)", date: meta.updatedAt ? "Updated " + niceDate(meta.updatedAt) : "" };
    if (meta && meta.status === "down") return { key: "down", label: "Taken down", date: meta.downAt ? "Since " + niceDate(meta.downAt) : "" };
    if (meta && meta.status === "paused") return { key: "break", label: "Paused by family", date: meta.updatedAt ? "Updated " + niceDate(meta.updatedAt) : "" };
    return { key: "live", label: "Live", date: meta && meta.updatedAt ? "Updated " + niceDate(meta.updatedAt) : "" };
  }
  if (!meta || slugsOf(account).length === 0) {
    return { key: "draft", label: "Draft", date: account.createdAt ? "Started " + niceDate(account.createdAt) : "" };
  }
  if (meta.status === "review") {
    return { key: "hidden", label: "Hidden (reports)", date: meta.updatedAt ? "Updated " + niceDate(meta.updatedAt) : "" };
  }
  if (meta.status === "down") {
    return { key: "down", label: "Taken down", date: meta.downAt ? "Since " + niceDate(meta.downAt) : "" };
  }
  if (comped(account)) {
    return { key: "free", label: "Free (friends & family)", date: account.compAt ? "Since " + niceDate(account.compAt) : "" };
  }
  if (paid(account)) {
    return { key: "paid", label: "Paid" + (account.planName ? " · " + account.planName : ""), date: "Through " + niceDate(account.paidUntil) };
  }
  if (inGrace(account)) {
    return { key: "grace", label: "Grace period", date: graceLeftDays(account) + " day" + (graceLeftDays(account) === 1 ? "" : "s") + " of grace left" };
  }
  if (onBreak(account) || trialOver(account, used)) {
    const ended = account.paidUntil ? "Plan ended " + niceDate(account.paidUntil) : account.trialEndsAt ? "Trial ended " + niceDate(account.trialEndsAt) : "";
    return { key: "break", label: "Taking a break", date: ended };
  }
  if (meta.status === "paused") {
    return { key: "break", label: "Paused by family", date: meta.updatedAt ? "Updated " + niceDate(meta.updatedAt) : "" };
  }
  if (meta.status === "offline") {
    return { key: "draft", label: "Unpublished", date: meta.updatedAt ? "Updated " + niceDate(meta.updatedAt) : "" };
  }
  return {
    key: "trial",
    label: "Free trial",
    date: (account.trialEndsAt ? "Ends " + niceDate(account.trialEndsAt) : "Not started")
  };
}

export const ADMIN_PAGE_SIZE = 50;
async function adminDashboardPage(origin, query) {
  // Three bulk reads (accounts, page records, trial counters) build every
  // row's status. The heavier per-row details — booking counts, names for
  // pages published before names were saved — are read only for the rows
  // actually shown, so the view costs the same at 50 families or 50,000.
  const metas = new Map();
  for (const [, raw] of await entries("pages/", ".json")) {
    const meta = parseOr(raw, null);
    if (meta && meta.slug && meta.status !== "redirect") metas.set(meta.slug, meta);
  }
  const accounts = [];
  for (const [, raw] of await entries("accounts/", ".json")) {
    const account = parseOr(raw, null);
    if (account && account.id) accounts.push(account);
  }
  const trialUsed = new Map();
  for (const [key, raw] of await entries("trials/", ".json")) {
    const n = Number(parseOr(raw, {}).used);
    trialUsed.set(key.slice(7, -5), Number.isFinite(n) && n > 0 ? n : 0);
  }
  const usedBy = (account) => trialUsed.get(sha(canonicalEmail(account.email) || account.email)) || trialUsed.get(sha(account.email)) || 0;
  const byAccount = new Map();
  for (const meta of metas.values()) {
    if (!meta.accountId) continue;
    if (!byAccount.has(meta.accountId)) byAccount.set(meta.accountId, []);
    byAccount.get(meta.accountId).push(meta);
  }
  const counts = { accounts: 0, live: 0, trial: 0, paid: 0, free: 0, grace: 0, break: 0, hidden: 0, bookings: 0, legacy: 0 };
  for (const meta of metas.values()) {
    if (meta.status === "live") counts.live += 1;
    if (meta.status === "review") counts.hidden += 1;
    if (meta.legacyInbox) counts.legacy += 1;
  }
  const rows = [];
  const seen = new Set();
  const cardBiz = (meta) => String((meta && meta.names && meta.names.biz) || (meta && meta.card && meta.card.title) || "");
  for (const account of accounts) {
    counts.accounts += 1;
    if (comped(account)) counts.free += 1;
    // Family plan: one row per page the account owns, all sharing the
    // account's status and the account-level comp button (making a family
    // free frees every page at once). Page records that name this account
    // are adopted even if the account's slug set somehow missed them.
    const ownedMetas = [];
    for (const slug of slugsOf(account)) {
      const meta = metas.get(slug);
      if (meta && !ownedMetas.includes(meta)) ownedMetas.push(meta);
    }
    for (const meta of byAccount.get(account.id) || []) if (!ownedMetas.includes(meta)) ownedMetas.push(meta);
    for (const meta of ownedMetas) seen.add(meta.slug);
    const used = usedBy(account);
    // The summary tiles count each account once, by its primary page's
    // status; the rows below carry each page's own status.
    const headStatus = adminStatus(account, ownedMetas[0] || null, used);
    if (headStatus.key === "trial") counts.trial += 1;
    if (headStatus.key === "paid") counts.paid += 1;
    if (headStatus.key === "grace") counts.grace += 1;
    if (headStatus.key === "break") counts.break += 1;
    if (!ownedMetas.length) {
      rows.push({ account, meta: null, index: 0, id: account.id, comp: comped(account), slug: account.slug || "", email: account.email || "", status: headStatus, reports: 0, pageStatus: "", search: (account.slug || "") + " " + (account.email || ""), sortAt: account.createdAt || "" });
      continue;
    }
    for (const [index, meta] of ownedMetas.entries()) {
      rows.push({ account, meta, index, id: account.id, comp: comped(account), slug: meta.slug, email: account.email || "", status: adminStatus(account, meta, used), reports: Array.isArray(meta.reports) ? meta.reports.length : 0, pageStatus: meta.status || "", search: meta.slug + " " + (account.email || "") + " " + cardBiz(meta), sortAt: meta.updatedAt || account.createdAt || "" });
    }
  }
  for (const meta of metas.values()) {
    if (seen.has(meta.slug)) continue;
    rows.push({ account: null, meta, index: 0, id: "", comp: false, slug: meta.slug, email: "", status: adminStatus(null, meta, 0), reports: Array.isArray(meta.reports) ? meta.reports.length : 0, pageStatus: meta.status || "", search: meta.slug + " " + cardBiz(meta), sortAt: meta.updatedAt || "" });
  }
  rows.sort((a, b) => String(b.sortAt).localeCompare(String(a.sortAt)));
  const q = String((query && query.get && query.get("q")) || "").trim().toLowerCase().slice(0, 80);
  const only = String((query && query.get && query.get("show")) || "");
  let matched = q ? rows.filter((row) => row.search.toLowerCase().includes(q)) : rows;
  if (only === "reported") matched = matched.filter((row) => row.reports > 0 || row.pageStatus === "review" || row.pageStatus === "down");
  const pages = Math.max(1, Math.ceil(matched.length / ADMIN_PAGE_SIZE));
  const pageNo = Math.min(pages, Math.max(1, Math.floor(Number(query && query.get && query.get("page")) || 1)));
  const shown = matched.slice((pageNo - 1) * ADMIN_PAGE_SIZE, pageNo * ADMIN_PAGE_SIZE);
  // Details for the rows on screen only.
  const requestsFor = new Map();
  for (const row of shown) {
    row.legacyInbox = false; row.biz = ""; row.first = ""; row.bookings = 0;
    if (row.account && !requestsFor.has(row.account.id)) requestsFor.set(row.account.id, await loadRequests(row.account.id));
    const requests = row.account ? requestsFor.get(row.account.id) : [];
    if (!row.meta) { row.bookings = requests.length; continue; }
    const names = await siteNames(row.meta.slug, row.meta);
    if (names.legacyInbox && !row.meta.legacyInbox) counts.legacy += 1;
    row.legacyInbox = names.legacyInbox; row.biz = names.biz; row.first = names.first;
    row.bookings = requests.filter((item) => (item.slug ? item.slug === row.meta.slug : row.index === 0)).length;
  }
  const backing = await store();
  if (typeof backing.sumArrayLengths === "function") counts.bookings = await backing.sumArrayLengths("requests/");
  else for (const [, raw] of await entries("requests/", ".json")) { const list = parseOr(raw, []); counts.bookings += Array.isArray(list) ? list.length : 0; }
  const linkTo = (n) => "/admin?page=" + n + (q ? "&q=" + encodeURIComponent(q) : "") + (only ? "&show=" + encodeURIComponent(only) : "");
  const pager = `<p style="display:flex;gap:14px;align-items:center;flex-wrap:wrap;margin:10px 0">${pageNo > 1 ? `<a href="${mailEscape(linkTo(pageNo - 1))}">← Newer</a>` : ""}<span>${matched.length === rows.length ? rows.length + " rows" : matched.length + " of " + rows.length + " rows"}${pages > 1 ? " · page " + pageNo + " of " + pages : ""}</span>${pageNo < pages ? `<a href="${mailEscape(linkTo(pageNo + 1))}">Older →</a>` : ""}</p>`;
  const searchForm = `<form method="get" action="/admin" style="display:flex;gap:8px;flex-wrap:wrap;margin:12px 0"><input type="search" name="q" value="${mailEscape(q)}" placeholder="Search link name, email, or business" style="flex:1;min-width:14rem;font:16px system-ui;padding:8px"><select name="show" style="font:16px system-ui;padding:8px"><option value="">All pages</option><option value="reported"${only === "reported" ? " selected" : ""}>Reported or taken down</option></select><button type="submit" style="font:16px system-ui;padding:8px 14px">Search</button>${q || only ? `<a href="/admin" style="align-self:center">Clear</a>` : ""}</form>`;
  // The latest payment that has not been refunded, on the family's first row.
  const refundLink = (row) => {
    if (!row.account || row.index !== 0) return "";
    const item = (Array.isArray(row.account.receipts) ? row.account.receipts : []).filter((r) => r && r.id && !r.refundedAt).pop();
    if (!item || !paid(row.account) || comped(row.account)) return "";
    const age = Math.floor((Date.now() - Date.parse(item.at || "")) / 864e5);
    return `<a href="/admin/refund?id=${mailEscape(row.id)}&amp;receipt=${mailEscape(item.id)}" style="display:inline-block;margin-top:6px;font-size:14px">Refund ${mailEscape(item.amountLabel || "")}</a><br><span style="font-size:13px;color:#5a6672">${age <= REFUND_DAYS ? "day " + Math.max(0, age) + " of " + REFUND_DAYS : "past " + REFUND_DAYS + " days"}</span>`;
  };
  const noteText = { "refund-done": "Refunded. The plan has ended and the family was emailed.", "refund-failed": "The refund did not go through. Nothing was changed. Check Stripe, then try again.", "refund-none": "That payment was already refunded." }[String((query && query.get && query.get("note")) || "")] || "";
  const actionForm = (path, slug, label) => `<form method="post" action="/admin/${path}" style="margin:0 0 4px"><input type="hidden" name="slug" value="${mailEscape(slug)}"><button type="submit" style="font:14px system-ui;padding:6px 10px">${label}</button></form>`;
  const pageActions = (row) => {
    if (!row.slug || !row.pageStatus) return "—";
    if (row.pageStatus === "down") return actionForm("restore", row.slug, "Put back");
    return (row.pageStatus === "review" || row.reports > 0 ? actionForm("restore", row.slug, row.pageStatus === "review" ? "Restore" : "Clear reports") : "") + actionForm("takedown", row.slug, "Take down");
  };
  const consentAdminLabel = (account) => {
    if (!account) return "";
    if (account.consentMethod === "card_charge" && account.consentRefundedAt) return "Consent: $0.50 card charge refunded";
    if (account.consentMethod === "card_charge") return "Consent: $0.50 card refund pending";
    if (account.consentMethod === "plan_payment" && account.consentAt) return "Consent: plan payment";
    if (account.consentAt) return "Consent: recorded";
    return "Consent: not verified";
  };
  const tile = (n, label) => `<div style="border:1px solid #ccd2d8;border-radius:10px;padding:10px 14px;min-width:6.5rem"><div style="font-size:28px;font-weight:800">${n}</div><div>${label}</div></div>`;
  // Health: if email stops going out, families stop hearing about bookings
  // and nothing else says so. Show the queue and the daily job on the
  // first screen the operator sees.
  const health = await systemHealth();
  const healthBox = `<div style="margin:12px 0;padding:12px 14px;border-radius:10px;border:2px solid ${health.problems.length ? "#b91c1c;background:#fef2f2" : "#15803d;background:#f0fdf4"}"><b>${health.problems.length ? "Needs attention" : "All systems normal"}</b>${health.problems.length ? `<ul style="margin:6px 0 0 18px;padding:0">${health.problems.map((p) => `<li>${mailEscape(p)}</li>`).join("")}</ul>` : ""}<div style="font-size:14px;color:#3b4652;margin-top:4px">${mailEscape(health.summary)}</div></div>`;
  const tiles = [
    tile(counts.accounts, "Accounts"),
    tile(counts.live, "Sites live"),
    tile(counts.trial, "In trial"),
    tile(counts.paid, "Paid"),
    tile(counts.free, "Free"),
    tile(counts.grace, "In grace"),
    tile(counts.break, "Taking a break"),
    tile(counts.hidden, "Hidden by reports"),
    tile(counts.legacy, "Legacy inbox"),
    tile(counts.bookings, "Bookings stored")
  ].join("");
  const body = shown.map((row) => `<tr>
<td style="padding:8px;vertical-align:top">${row.biz ? `<b>${mailEscape(row.biz)}</b>` : ""}${row.first ? `<br>${mailEscape(row.first)}` : ""}${!row.biz && !row.first ? "—" : ""}</td>
<td style="padding:8px;vertical-align:top">${row.slug ? `<a href="${mailEscape((origin || "") + "/" + row.slug)}">/${mailEscape(row.slug)}</a>` : "—"}</td>
<td style="padding:8px;vertical-align:top">${row.email ? mailEscape(row.email) : "—"}</td>
<td style="padding:8px;vertical-align:top">${mailEscape(row.status.label)}${row.status.date ? `<br><span style="color:#5a6672">${mailEscape(row.status.date)}</span>` : ""}${row.index === 0 && row.account ? `<br><span style="color:#5a6672">${mailEscape(consentAdminLabel(row.account))}</span>` : ""}${row.legacyInbox ? `<br><span style="display:inline-block;margin-top:4px;padding:1px 8px;border-radius:999px;background:#fde68a;border:1px solid #d97706;color:#7c2d12;font-size:13px;font-weight:700">Legacy inbox</span>` : ""}</td>
<td style="padding:8px;vertical-align:top">${row.bookings}</td>
<td style="padding:8px;vertical-align:top">${row.reports}</td>
<td style="padding:8px;vertical-align:top">${row.id ? `<form method="post" action="/admin/comp"><input type="hidden" name="id" value="${mailEscape(row.id)}"><input type="hidden" name="on" value="${row.comp ? "0" : "1"}"><button type="submit" style="font:14px system-ui;padding:6px 10px">${row.comp ? "Remove free" : "Make free"}</button></form>${refundLink(row)}` : "—"}</td>
<td style="padding:8px;vertical-align:top">${pageActions(row)}</td>
</tr>`).join("");
  return html(200, `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Hustle Builder admin</title></head><body>
<main style="max-width:64rem;margin:2rem auto;font:16px/1.5 system-ui,sans-serif;padding:0 1rem">
<div style="display:flex;justify-content:space-between;align-items:center;gap:1rem">
<h1 style="margin:0">Hustle Builder admin</h1>
<form method="post" action="/admin/logout"><button type="submit" style="font:16px system-ui;padding:8px 14px">Sign out</button></form>
</div>
${healthBox}
<div style="display:flex;flex-wrap:wrap;gap:10px;margin:18px 0">${tiles}</div>
${await funnelTable()}
${noteText ? `<p style="padding:10px 14px;border:1px solid #ccd2d8;border-radius:10px;background:#f4f6f8"><b>${mailEscape(noteText)}</b></p>` : ""}
${searchForm}${pager}
<table style="border-collapse:collapse;width:100%">
<thead><tr style="text-align:left;border-bottom:2px solid #1d2226">
<th style="padding:8px">Business · kid</th><th style="padding:8px">Page</th><th style="padding:8px">Parent email</th><th style="padding:8px">Status</th><th style="padding:8px">Bookings</th><th style="padding:8px">Reports</th><th style="padding:8px">Plan</th><th style="padding:8px">Page</th>
</tr></thead>
<tbody>${body || `<tr><td colspan="8" style="padding:8px">${rows.length ? "Nothing matches that search." : "No accounts yet."}</td></tr>`}</tbody>
</table>
${pages > 1 ? pager : ""}
<p style="color:#5a6672">Bookings are the requests still stored per family (each is deleted about 30 days after the scheduled job, or arrival if undated). Reports are the reports on a page right now; three hide a page automatically. “Restore” or “Clear reports” puts it back and clears them. “Take down” removes a page from public view and stops the family republishing it until you “Put back”. “Make free” puts a family on the friends &amp; family plan: no payment, no trial clock, no renewal emails. “Remove free” hands the account back to whatever its trial or paid dates say. “Refund” shows on a paid family’s latest payment: it asks you to confirm, sends the money back through Stripe, and ends the plan that payment bought. The terms promise a full refund within ${REFUND_DAYS} days.</p>
</main></body></html>`);
}

// Legacy reference policy kept exported/in-file for security test assertions;
// active host-rendered HTML responses use the stricter CSP in html() above.
const PAGE_CSP = "default-src 'self'; script-src 'unsafe-inline'; connect-src 'self'; img-src 'self' data: blob:; style-src 'unsafe-inline'; font-src 'self' data:; form-action 'self'; base-uri 'none'; frame-ancestors 'none'";

// Page view counts: a small motivation number for the kid ("your page has
// been viewed N times"). Only aggregate counts are stored — a running total
// plus one bucket per day — in views/<slug>.json, apart from the page record.
// No visitor addresses, user agents, or per-visit data of any kind are kept.
// A count happens only when the real page is served (below, at the one
// return that hands out the page HTML): the break / pause / review / missing
// pages never count, and neither do the family's own checks of their page,
// the operator's admin visits, obvious bots and link previews, or non-GET
// requests. Counting is best-effort — a store hiccup must never break the
// page — and read-modify-write like countKey, so two views landing in the
// same instant can undercount by one. At this app's traffic that is fine.
const VIEW_BOT_UA = /bot|crawler|spider|preview|facebookexternalhit/i;
const VIEW_KEEP_DAYS = 35;
function viewDayKey(when = Date.now()) {
  return new Date(when).toISOString().slice(0, 10);
}
async function noteView(slug, meta, view) {
  try {
    if (!view || view.method !== "GET") return;
    const headers = view.headers || {};
    const ua = String(headers["user-agent"] || headers["User-Agent"] || "");
    if (VIEW_BOT_UA.test(ua)) return;
    if (await adminAuthed(headers)) return;
    if (meta && meta.accountId) {
      const viewer = (await accountByTokenValue(cookieValue(headers.cookie || headers.Cookie, SESSION_COOKIE)))
        || (await accountByToken(headers.authorization || headers.Authorization));
      if (viewer && viewer.id === meta.accountId) return;
    }
    const backing=await store();
    if(backing.incrementView)return backing.incrementView(slug,viewDayKey(),viewDayKey(Date.now()-VIEW_KEEP_DAYS*864e5));
    const key = "views/" + slug + ".json";
    const rec = (await readJson(key)) || { total: 0, days: {} };
    rec.total = (Number(rec.total) || 0) + 1;
    if (!rec.days || typeof rec.days !== "object") rec.days = {};
    const today = viewDayKey();
    rec.days[today] = (Number(rec.days[today]) || 0) + 1;
    const cutoff = viewDayKey(Date.now() - VIEW_KEEP_DAYS * 864e5);
    for (const day of Object.keys(rec.days)) if (day < cutoff) delete rec.days[day];
    await writeJson(key, rec);
  } catch { /* counting never breaks the page */ }
}
async function viewCounts(slug) {
  const rec = (await readJson("views/" + slug + ".json")) || { total: 0, days: {} };
  let last7 = 0;
  for (let i = 0; i < 7; i++) last7 += Number((rec.days || {})[viewDayKey(Date.now() - i * 864e5)]) || 0;
  return { total: Number(rec.total) || 0, last7 };
}

// The "Built with Hustle Builder" belt: a slim credit strip the host adds
// to a kid's page when the page is SERVED, not when it is published — so
// pages already out in the world carry it too, and it can be restyled or
// removed later in this one place. It is attached at the same single
// return that hands out the real page HTML (and counts the view), so the
// break / pause / review / down / missing pages never get one. The belt
// is inert markup with inline styles only — a published page's CSP
// allows inline styles but no outside scripts, images or fonts — and it
// sits in normal flow at the very end of the page, never fixed over the
// booking buttons. Its own dark strip and text colors are declared on
// the belt itself, so it reads the same on light and dark kid pages. A
// page whose stored HTML somehow already carries the marker is served
// exactly as stored, never double-belted.
const BELT_MARKER = 'id="hb-belt"';
function beltHtml(slug) {
  const ref = /^[a-z0-9][a-z0-9-]{1,40}$/.test(String(slug || "")) ? encodeURIComponent(slug) : "";
  const href = "https://hustlebuilder.org/?for=parents" + (ref ? "&ref=" + ref : "");
  return `<div id="hb-belt" style="margin:28px 0 0;padding:16px 14px;background:var(--card,#181f26);border-top:1px solid var(--line,rgba(255,255,255,.12));text-align:center;font:14px/1.4 system-ui,sans-serif;color:var(--mute,#aeb8c2)"><a href="${href}" target="_top" style="display:inline-flex;align-items:center;gap:7px;padding:9px 16px;border-radius:999px;background:var(--bg2,rgba(255,255,255,.06));border:1px solid var(--line,rgba(255,255,255,.14));color:var(--bone,#f4f1eb);text-decoration:none;font-weight:700"><svg width="12" height="12" viewBox="0 0 16 16" aria-hidden="true"><polygon points="9,1 3,9 7,9 6,15 13,7 9,7" fill="var(--accent,#CF4335)"/></svg>Make one for your kid, free for 14 days</a></div>`;
}
function withBelt(pageHtml, slug) {
  if (typeof pageHtml !== "string" || pageHtml.includes(BELT_MARKER)) return pageHtml;
  const at = pageHtml.toLowerCase().lastIndexOf("</body>");
  const belt = beltHtml(slug);
  return at >= 0
    ? pageHtml.slice(0, at) + belt + "\n" + pageHtml.slice(at)
    : pageHtml + belt;
}

const OWNER_BAR_MARKER = 'id="hb-owner-bar"';
function ownerBarBase(reqOrigin) {
  try {
    if (reqOrigin) return new URL(reqOrigin).origin;
  } catch { /* fall back */ }
  return "https://hustlebuilder.org";
}
async function viewerOwnsPage(meta, view) {
  try {
    if (!meta || !meta.accountId || !view || !view.headers) return false;
    const headers = view.headers;
    const viewer = (await accountByTokenValue(cookieValue(headers.cookie || headers.Cookie, SESSION_COOKIE)))
      || (await accountByToken(headers.authorization || headers.Authorization));
    return !!(viewer && viewer.id === meta.accountId);
  } catch { return false; }
}
function ownerBarHtml(slug, status, reqOrigin) {
  const base = ownerBarBase(reqOrigin);
  const enc = encodeURIComponent(slug);
  const paused = status === "paused";
  const dot = paused ? "#f59e0b" : "#22c55e";
  const label = paused ? "Owner · Paused" : "Owner · Live";
  const pauseHref = base + "/?account=1&action=" + (paused ? "resume" : "pause") + "&slug=" + enc;
  const pauseText = paused ? "Unpause page" : "Pause page";
  const pill = "display:inline-flex;align-items:center;justify-content:center;min-height:36px;padding:0 13px;border-radius:999px;font:700 13px/1.1 system-ui,-apple-system,sans-serif;text-decoration:none;white-space:nowrap;";
  return `<div id="hb-owner-bar" role="region" aria-label="Owner controls" style="position:sticky;top:0;z-index:2147483000;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 12px;padding:8px 14px;background:#16201C;color:#F7F4EE;border-bottom:2px solid #CF4335;box-shadow:0 4px 16px rgba(0,0,0,.28);font:600 13px/1.2 system-ui,-apple-system,sans-serif;box-sizing:border-box">`
    + `<span style="display:inline-flex;align-items:center;gap:7px;white-space:nowrap"><span aria-hidden="true" style="width:8px;height:8px;border-radius:999px;background:${dot};display:inline-block;flex:none"></span><span>${label}</span></span>`
    + `<nav aria-label="Manage this page" style="display:flex;flex-wrap:wrap;align-items:center;gap:6px">`
    + `<a href="${base}/?edit=${enc}" target="_top" style="${pill}background:#CF4335;color:#FFFFFF;border:1px solid #CF4335">Edit this page</a>`
    + `<a href="${base}/?jobs=${enc}" target="_top" style="${pill}background:#24332C;color:#F7F4EE;border:1px solid #3C5046">Manage jobs</a>`
    + `<a href="${pauseHref}" target="_top" style="${pill}background:#24332C;color:#F7F4EE;border:1px solid #3C5046">${pauseText}</a>`
    + `<a href="${base}/?account=1" target="_top" style="${pill}background:transparent;color:#F7F4EE;border:1px solid #4A5F55">Back to account</a>`
    + `</nav></div>`;
}
function withMultiJobSelector(pageHtml) {
  if (typeof pageHtml !== "string" || pageHtml.includes('id="svcMulti"') || !pageHtml.includes('id="svc"')) return pageHtml;
  const css = `<style>.svc-multi{margin:-4px 0 14px}.svc-multi-lbl{margin:0 0 8px;font-size:13.5px;font-weight:700;color:var(--mute)}.svc-multi-grid{display:flex;flex-wrap:wrap;gap:8px}.svc-extra{display:inline-flex!important;flex-direction:row!important;align-items:center;gap:8px;margin:0!important;padding:9px 13px;border-radius:10px;border:1.5px solid var(--line);background:var(--card,transparent);font-size:14px;font-weight:600;color:var(--bone);cursor:pointer;min-height:42px}.svc-extra input{width:18px!important;height:18px!important;min-height:0!important;margin:0!important;accent-color:var(--accent);flex:none}.svc-extra.is-on{border-color:var(--accent);box-shadow:0 0 0 1px var(--accent)}</style>`;
  const js = `<script>(function(){try{var C=window.__C,sel=document.getElementById("svc"),wrap=document.getElementById("svcMulti");if(!C||!Array.isArray(C.services)||C.services.length<2||!sel||!wrap)return;var extras=[];function pnum(nm){var n=0;C.services.forEach(function(s){if(s&&s.n===nm){var m=String(s.p||"").match(/\\d+(?:\\.\\d{1,2})?/);if(m)n=Number(m[0])||0;}});return n;}function names(){if(sel.value==="Something else")return ["Something else"];var o=[sel.value];extras.forEach(function(x){if(x&&o.indexOf(x)<0)o.push(x);});return o;}function sum(){var s=0,a=false;names().forEach(function(nm){var v=pnum(nm);if(v>0){s+=v;a=true;}});return a?Math.round(s*100)/100:0;}function syncUI(){var ns=names();document.querySelectorAll(".rates li[data-svc]").forEach(function(li){li.classList.toggle("is-picked",ns.indexOf(li.getAttribute("data-svc"))>=0);});var box=document.getElementById("bookSummary");if(box&&!box.hidden&&ns.length>1){var sp=box.querySelector("span");if(sp){var tot=sum(),rest=sp.textContent.split(" · ").slice(1);sp.textContent=[ns.join(" + ")+(tot>0?" ($"+(tot%1===0?tot:tot.toFixed(2))+")":"")].concat(rest).join(" · ");}}}function render(){wrap.innerHTML="";var others=C.services.filter(function(s){return s&&s.n&&s.n!==sel.value;});if(!others.length||sel.value==="Something else"){wrap.hidden=true;return;}wrap.hidden=false;var p=document.createElement("p");p.className="svc-multi-lbl";p.textContent="Add more jobs (optional)";wrap.appendChild(p);var g=document.createElement("div");g.className="svc-multi-grid";others.forEach(function(s){var on=extras.indexOf(s.n)>=0,lb=document.createElement("label");lb.className="svc-extra"+(on?" is-on":"");var cb=document.createElement("input");cb.type="checkbox";cb.checked=on;cb.addEventListener("change",function(){if(cb.checked){if(extras.indexOf(s.n)<0)extras.push(s.n);}else{extras=extras.filter(function(x){return x!==s.n;});}lb.classList.toggle("is-on",cb.checked);syncUI();});var sp=document.createElement("span");sp.textContent=s.n+(s.p?" ("+s.p+")":"");lb.appendChild(cb);lb.appendChild(sp);g.appendChild(lb);});wrap.appendChild(g);}sel.addEventListener("change",function(){extras=extras.filter(function(x){return x!==sel.value;});if(sel.value==="Something else")extras=[];render();setTimeout(syncUI,0);});render();if(window.fetch){var origFetch=window.fetch.bind(window);window.fetch=function(url,init){try{if(extras.length&&sel.value!=="Something else"&&init&&String(init.method||"GET").toUpperCase()==="POST"&&typeof init.body==="string"&&String(url||"").indexOf("/api/book")>=0){var b=JSON.parse(init.body);if(b&&typeof b==="object"){b.service=names().join(" + ");var tot=sum();if(tot>0)b.price=String(tot);init=Object.assign({},init,{body:JSON.stringify(b)});}}}catch(e){}return origFetch(url,init);};}}catch(e){}})();</script>`;
  let out = pageHtml;
  const anchor = '<label>What do you need?<select id="svc"></select></label>';
  if (!out.includes(anchor)) return pageHtml;
  out = out.replace(anchor, anchor + '\n      <div id="svcMulti" class="svc-multi" hidden></div>');
  if (out.includes("</head>")) out = out.replace("</head>", css + "</head>");
  if (out.includes("</body>")) out = out.replace("</body>", js + "</body>");
  return out;
}
function withOwnerBar(pageHtml, slug, status, reqOrigin) {
  if (typeof pageHtml !== "string" || pageHtml.includes(OWNER_BAR_MARKER)) return pageHtml;
  const bar = ownerBarHtml(slug, status, reqOrigin);
  const openBody = pageHtml.match(/<body\b[^>]*>/i);
  if (openBody && typeof openBody.index === "number") {
    const at = openBody.index + openBody[0].length;
    return pageHtml.slice(0, at) + "\n" + bar + "\n" + pageHtml.slice(at);
  }
  return bar + "\n" + pageHtml;
}

/* A neighbor's review goes to the parent and stays hidden. Only the parent can
   put it on the page. It comes in through the booking address so the public
   page's sandbox does not have to open to anything new. */
const MAX_REVIEWS_KEPT = 40;
async function takeReview(body, { slug, meta, account, req, origin }) {
  const fail = (status, error, message) => json(status, { ok: false, error, message });
  if (String(body.hp || body.company || "").trim()) return json(200, { ok: true });
  const waited = Number(body.t);
  if (!Number.isFinite(waited) || waited < MIN_FORM_MS) return fail(400, "fast", "Wait a few seconds, then send it again.");
  const clean = (v, n) => decodeContactObfuscation(String(v || "")).replace(/[\u0000-\u001f<>]+/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
  const name = firstName(clean(body.name, 40)), text = clean(body.text, 300), stars = Math.round(Number(body.stars));
  if (!name || text.length < 3 || !(stars >= 1 && stars <= 5)) return fail(400, "fields", "Add your first name and a line or two about the job.");
  if (/https?:|www\.|\S@\S+\.\S|(?:\d[\s().-]*){7,}/i.test(name + " " + text)) return fail(400, "contact", "Please leave out links, email addresses, and phone numbers.");
  if (wordHits(name + " " + text).block) return fail(400, "moderation", "Please remove the blocked word before sending your review.");
  const list = Array.isArray(meta.reviewsIn) ? meta.reviewsIn : [];
  if (list.some((r) => r.name === name && r.text === text)) return json(200, { ok: true, duplicate: true });
  if (await countKey(counterKey("review-ip", clientIp(req)), 5) || await countKey(counterKey("review-page", slug), 10)) return fail(429, "limit", "That’s enough reviews for today. Please try again tomorrow.");
  const kept = [...list, { id: "v" + rand(8), name, stars, text, status: "waiting", at: new Date().toISOString() }];
  // Make room by dropping the oldest ones nobody chose to show.
  while (kept.length > MAX_REVIEWS_KEPT) { const at = kept.findIndex((r) => r.status !== "shown"); kept.splice(at < 0 ? 0 : at, 1); }
  meta.reviewsIn = kept;
  await writeJson("pages/" + slug + ".json", meta);
  const names = await siteNames(slug, meta), biz = names.biz || "your page";
  const lead = name + " left a " + stars + "-star review for " + biz + ". It is not on the page. Open your account to show it or delete it.";
  await sendMail({
    to: account.email, replyTo: supportReply(), forParent: true, origin,
    subject: "A neighbor left a review for " + biz,
    text: lead + "\n\n\"" + text + "\"\n\nOnly show a review from someone you know hired your kid.\n\n" + accountUrl(origin),
    html: "<div style=\"font:18px/1.45 system-ui,sans-serif\"><p>" + mailEscape(lead) + "</p><p>&ldquo;" + mailEscape(text) + "&rdquo;</p><p>Only show a review from someone you know hired your kid.</p>" + mailButton(accountUrl(origin), "Open my account") + "</div>"
  });
  return json(200, { ok: true });
}

async function serveSlug(slug, view, reqOrigin) {
  const origin = await publicOrigin(reqOrigin);
  const res = await serveSlugInner(slug, view, origin);
  if (res && res.headers && String(res.headers["content-type"] || "").includes("text/html")) {
    const prevVary = String(res.headers.vary || res.headers.Vary || "");
    const vary = prevVary && !/\bcookie\b/i.test(prevVary) ? prevVary + ", Cookie" : (prevVary || "Cookie");
    res.headers = {...res.headers,"vary":vary,"content-security-policy":"sandbox allow-scripts allow-forms allow-popups allow-top-navigation-by-user-activation; default-src 'none'; script-src 'unsafe-inline'; connect-src "+(origin?new URL(origin).origin+"/api/book":"'self'")+"; img-src "+(origin?new URL(origin).origin:"'self'")+" data: blob:; style-src 'unsafe-inline'; font-src data:; form-action 'none'; base-uri 'none'; frame-ancestors 'none'",'referrer-policy':'no-referrer'};
    if(slug === "taylor-demo") res.headers["content-security-policy"] = res.headers["content-security-policy"].replace(/connect-src [^;]+;/,"connect-src 'none';");
  }
  return res;
}

async function serveSlugInner(slug, view, origin) {
  const lower = String(slug || "").toLowerCase();
  if (lower === "privacy") return privacyPage();
  // Easy addresses to type or say: hustlebuilder.org/account and /login go
  // straight to the parent account screen (case-insensitive for mobile keyboards).
  if (lower === "account" || lower === "login" || lower === "signin") return redirect("/?account=1");
  if (lower === "security") return securityPage();
  if (lower === "retention") return retentionPage();
  if (lower === "terms") return termsPage();
  if (lower === "taylor-demo") return html(200,await taylorDemoHtml());
  const why = checkSlug(slug);
  if (why) return missingPage(slug, false);
  const meta = await readJson("pages/" + slug + ".json");
  if (!meta) return missingPage(slug, false);
  if (meta.status === "down") return missingPage(slug, true);
  if (meta.status === "review") return shell(200, "Hidden for review", `<h1>Hidden for now</h1><p>This page is hidden while it is being checked. Nothing new is being scheduled.</p>`);
  if (meta.status === "redirect" && meta.to) {
    if (Date.parse(meta.until || "") > Date.now()) return redirect("/" + meta.to);
    return missingPage(slug, false);
  }
  if (meta.status === "paused") {
    const pausedRes = pausePage();
    if (await viewerOwnsPage(meta, view)) pausedRes.body = withOwnerBar(pausedRes.body, slug, "paused", origin);
    return pausedRes;
  }

  if (meta.status !== "live") return missingPage(slug, false);
  const account = meta.accountId ? await readJson("accounts/" + meta.accountId + ".json") : null;
  if (account && (onBreak(account) || trialOver(account))) return breakPage();
  const stored = await (await store()).get("pages/" + slug + ".html");
  const kid = String((meta.names && meta.names.first) || "").trim().split(/\s+/)[0].slice(0, 40);
  const page = familyVenmo(stripParentContact(stored), account && account.venmo, kid);
  if (!page) return missingPage(slug, false);
  // The real page is the only response that gets the "Built with" belt,
  // added here at serve time so the stored page stays exactly as the
  // family published it. A signed-in owner of this exact page also sees
  // a server-rendered owner bar (never sent to neighbors or non-owners,
  // and keeping the sandbox CSP unchanged without allow-same-origin).
  let bodyHtml = withBelt(withSiteFavicon(withParentInquiry(withMultiJobSelector(withShownReviews(page,meta.reviewsIn)),slug)), slug);
  if (await viewerOwnsPage(meta, view)) bodyHtml = withOwnerBar(bodyHtml, slug, "live", origin);
  const res = html(200, bodyHtml);
  // The response is settled; only now does the view count. noteView swallows
  // its own errors, and every other return above (break, pause, review,
  // missing, down, redirect) leaves the counter untouched.
  res.viewEvent={slug,meta,view};
  return res;
}

function parseBody(raw) {
  if (!raw) return {};
  const s = String(raw).trim();
  if (!s) return {};
  if (s[0] !== "{" && s[0] !== "[") {
    if (!s.includes("=")) return {};
    return Object.fromEntries(new URLSearchParams(s));
  }
  try { const value=JSON.parse(s);return value&&typeof value==="object"&&!Array.isArray(value)?value:null; }
  catch { return null; }
}

export function stripeSignatureOk(payload, header, secret, now = Date.now()) {
  const h = String(header || "");
  const t = (h.match(/(?:^|,)t=(\d+)/) || [])[1];
  const v1s = [...h.matchAll(/(?:^|,)v1=([a-f0-9]+)/g)].map(m => m[1]);
  if (!t || !v1s.length || !secret) return false;
  const ts = Number(t);
  if (!Number.isFinite(ts) || Math.abs(now - ts * 1000) > 5 * 60 * 1000) return false;
  const expect = createHmac("sha256", secret).update(t + "." + payload).digest("hex");
  return v1s.some(v1 => safeEqual(expect, v1));
}

async function publicOrigin(reqOrigin) {
  return String(process.env.PUBLIC_ORIGIN || reqOrigin || "").replace(/\/$/, "");
}

export function petOgImage(origin, pets) {
  const base = String(origin || "").replace(/\/$/, "");
  let host = "";
  try { host = new URL(base).hostname; } catch { host = ""; }
  const root = !base || /(^|\.)hustlebuilder\.org$/i.test(host) ? "https://hustlebuilder.org" : base;
  // The original dog share picture stays the default, including mixed sets
  // that are not a single animal or the dog-and-cat pair. A chosen animal
  // uses that animal's picture.
  let file = "pet-og.jpg";
  if (pets != null) {
    const pick = petHeroPick(pets);
    if (pick.kind === "photo" && pick.id !== "dog") file = pick.file;
  }
  return root + "/assets/pets/" + file;
}

// The family's time zone, saved from the parent's browser at publish.
function tzOf(account) { return validTz(account && account.tz) || DEFAULT_TZ; }
function jobsKey(accountId) { return "caljobs/" + accountId + ".json"; }

async function loadJobs(accountId, tz) {
  const raw = await readJson(jobsKey(accountId));
  const jobs = Array.isArray(raw) ? raw : [];
  const kept = pruneJobs(jobs, Date.now(), tz).slice(-200);
  if (kept.length !== jobs.length) await saveJobs(accountId, kept, tz);
  return kept;
}
async function saveJobs(accountId, jobs, tz) {
  const kept = pruneJobs(jobs, Date.now(), tz).sort((a, b) => String(a.start).localeCompare(String(b.start))).slice(-200);
  await writeJson(jobsKey(accountId), kept);
}

function calFeedsOf(account) {
  const raw = account && account.calFeeds;
  const out = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const [slug, token] of Object.entries(raw)) {
    const s = String(slug || "").trim().toLowerCase();
    const t = String(token || "").trim().toLowerCase();
    if (checkSlugShape(s) && /^[a-f0-9]{32,128}$/.test(t)) out[s] = t;
  }
  return out;
}
function feedForToken(account, token) {
  const want = String(token || "").trim().toLowerCase();
  if (!account || !/^[a-f0-9]{32,128}$/.test(want)) return null;
  if (account.calToken && safeEqual(String(account.calToken).toLowerCase(), want)) {
    return { slug: String(account.slug || "").trim().toLowerCase(), token: String(account.calToken).toLowerCase(), primary: true };
  }
  if (account.calAllToken && safeEqual(String(account.calAllToken).toLowerCase(), want)) {
    return { slug: "", token: String(account.calAllToken).toLowerCase(), all: true };
  }
  for (const [slug, value] of Object.entries(calFeedsOf(account))) {
    if (safeEqual(value, want)) return { slug, token: value, primary: false };
  }
  return null;
}
async function ensureCalToken(account) {
  if (account.calToken && /^[a-f0-9]{32,128}$/i.test(account.calToken)) return account;
  account.calToken = rand(24);
  await (await store()).put("caltokens/" + sha(account.calToken), account.id);
  await saveAccount(account);
  return account;
}
// The first published page keeps account.calToken. That is the URL a parent
// may already have subscribed. Later pages get their own token under the
// same caltokens/ prefix, stored on the account as calFeeds. The key names
// do not change.
async function ensurePageFeed(account, slug) {
  await ensureCalToken(account);
  const s = String(slug || "").trim().toLowerCase();
  const primary = String(account.slug || "").trim().toLowerCase();
  if (!s || s === primary || !slugsOf(account).includes(s)) return { slug: primary, token: String(account.calToken || "").toLowerCase() };
  const feeds = calFeedsOf(account);
  if (feeds[s] && feeds[s] !== String(account.calToken || "").toLowerCase()) return { slug: s, token: feeds[s] };
  const token = rand(24);
  account.calFeeds = { ...feeds, [s]: token };
  await (await store()).put("caltokens/" + sha(token), account.id);
  await saveAccount(account);
  return { slug: s, token };
}
// One extra token for a parent who wants every kid on a single calendar.
// It is stored beside the per-kid tokens and does not replace account.calToken,
// which is the URL a family may already have subscribed for the first page.
async function ensureParentFeed(account) {
  await ensureCalToken(account);
  const current = String(account.calAllToken || "").trim().toLowerCase();
  if (/^[a-f0-9]{32,128}$/.test(current) && current !== String(account.calToken || "").toLowerCase()) return current;
  const token = rand(24);
  account.calAllToken = token;
  await (await store()).put("caltokens/" + sha(token), account.id);
  await saveAccount(account);
  return token;
}
function retargetCalFeed(account, from, next) {
  const feeds = calFeedsOf(account);
  const old = String(from || "").trim().toLowerCase();
  const neu = String(next || "").trim().toLowerCase();
  if (!old || !neu || !feeds[old] || old === neu) return;
  feeds[neu] = feeds[old];
  delete feeds[old];
  account.calFeeds = feeds;
}
async function resetCalToken(account, slug) {
  const s = String(slug || "").trim().toLowerCase();
  const primary = String(account.slug || "").trim().toLowerCase();
  if (!s || s === primary || !slugsOf(account).includes(s)) {
    const prev = account.calToken || "";
    account.calToken = rand(24);
    await (await store()).put("caltokens/" + sha(account.calToken), account.id);
    if (prev) await (await store()).del("caltokens/" + sha(prev));
    await saveAccount(account);
    return { slug: primary, token: account.calToken };
  }
  const feeds = calFeedsOf(account);
  const prev = feeds[s] || "";
  const token = rand(24);
  account.calFeeds = { ...feeds, [s]: token };
  await (await store()).put("caltokens/" + sha(token), account.id);
  if (prev && prev !== String(account.calToken || "").toLowerCase()) await (await store()).del("caltokens/" + sha(prev));
  await saveAccount(account);
  return { slug: s, token };
}
async function accountByCalToken(token) {
  const clean = String(token || "").trim().toLowerCase();
  if (!/^[a-f0-9]{32,128}$/.test(clean)) return null;
  const id = await (await store()).get("caltokens/" + sha(clean));
  if (!id) return null;
  const account = await readJson("accounts/" + id.trim() + ".json");
  if (!account || !feedForToken(account, clean)) return null;
  return account;
}
async function feedPages(account) {
  const out = [];
  for (const slug of slugsOf(account)) {
    const meta = await readJson("pages/" + slug + ".json");
    const names = meta && meta.accountId === account.id ? await siteNames(slug, meta) : { first: "", biz: "" };
    out.push({ slug, kid: firstName(names.first || ""), business: String(names.biz || "").slice(0, 80) });
  }
  return out;
}
async function resolveFeedSlug(account, slug, cache) {
  const start = String(slug || "").trim().toLowerCase();
  if (!start) return "";
  if (cache.has(start)) return cache.get(start);
  let cur = start;
  const seen = [];
  let found = "";
  for (let i = 0; i < 5 && cur && !seen.includes(cur); i++) {
    seen.push(cur);
    if (slugsOf(account).includes(cur)) { found = cur; break; }
    const meta = await readJson("pages/" + cur + ".json");
    if (!meta || meta.accountId !== account.id || meta.status !== "redirect") break;
    cur = String(meta.to || "").trim().toLowerCase();
  }
  for (const item of seen) cache.set(item, found);
  if (!cache.has(start)) cache.set(start, found);
  return found;
}
async function ownerSlugForJob(account, job, request, pages, cache) {
  const explicit = String((job && job.slug) || (request && request.slug) || "").trim().toLowerCase();
  if (explicit) {
    const resolved = await resolveFeedSlug(account, explicit, cache);
    if (resolved) return resolved;
  }
  const kid = String((job && job.kid) || (request && request.kid) || "").trim().toLowerCase();
  if (!kid) return "";
  const hits = pages.filter((page) => String(page.kid || "").trim().toLowerCase() === kid);
  if (hits.length === 1) return hits[0].slug;
  if (hits.length > 1) return "*";
  return "";
}
async function calendarList(account, origin) {
  const pages = await feedPages(account);
  const list = [];
  for (const page of pages) {
    const feed = await ensurePageFeed(account, page.slug);
    list.push({
      slug: page.slug,
      kid: page.kid,
      business: page.business,
      name: calendarTitle(page.kid, page.business),
      ...feedLinks(origin, feed.token)
    });
  }
  return list;
}

function checkSlugShape(slug) { return /^[a-z0-9][a-z0-9-]{1,40}$/.test(String(slug || "")); }

// A renamed page keeps the HTML the family already published. Swap the
// address baked into that file so booking, sharing, the report link, and
// the card image follow the new slug. The old address still redirects.
export function rewritePublishedSlug(html, from, next) {
  const old = String(from || "").trim().toLowerCase();
  const neu = String(next || "").trim().toLowerCase();
  if (!checkSlugShape(old) || !checkSlugShape(neu) || old === neu) return String(html || "");
  const pairs = [
    ["/api/report/" + old, "/api/report/" + neu],
    ["/api/card/" + old + ".png", "/api/card/" + neu + ".png"],
    ["/api/qr/" + old + ".png", "/api/qr/" + neu + ".png"],
    ['"slug":"' + old + '"', '"slug":"' + neu + '"'],
    ["/" + old + '"', "/" + neu + '"'],
    ["/" + old + "'", "/" + neu + "'"],
    ["ref=" + encodeURIComponent(old), "ref=" + encodeURIComponent(neu)],
    ["ref=" + old, "ref=" + neu]
  ];
  let out = String(html || "");
  for (const [was, now] of pairs) out = out.split(was).join(now);
  return out;
}
function clipField(v, n) { return String(v || "").replace(/[\r\n]+/g, " ").trim().slice(0, n); }

function cleanDeviceJob(input, allowed) {
  const id = String((input && input.id) || "").trim();
  const start = String((input && input.start) || "").trim();
  if (!/^[A-Za-z0-9_-]{6,80}$/.test(id)) return null;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(start) || jobInstant(start) == null) return null;
  const job = {
    id,
    source: "device",
    service: clipField(input.service, 80),
    customer: clipField(input.customer, 60),
    address: clipField(input.address, 120),
    start,
    note: clipField(input.note, 300),
    createdAt: new Date().toISOString()
  };
  const amount = clipField(input.amount, 20);
  if (amount) job.amount = amount;
  const slug = String((input && input.slug) || "").trim().toLowerCase();
  if (Array.isArray(allowed) && allowed.includes(slug)) job.slug = slug;
  const kid = clipField(input && input.kid, 40);
  if (kid) job.kid = kid;
  const business = clipField(input && input.business, 80);
  if (business) job.business = business;
  if (checkPage("<!-- hb-public -->" + [job.service, job.customer, job.address, job.note, job.amount || "", job.kid || "", job.business || ""].join(" "))) return null;
  return job;
}

function calendarResponse(status, body) {
  return {
    status,
    headers: {
      "content-type": "text/calendar; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff"
    },
    body
  };
}

async function serveCalendar(token) {
  const clean = String(token || "").trim().toLowerCase();
  const account = await accountByCalToken(clean);
  if (!account) return json(404, { ok: false, error: "missing" });
  const hit = feedForToken(account, clean);
  if (!hit) return json(404, { ok: false, error: "missing" });
  const jobs = await loadJobs(account.id, tzOf(account));
  // Stored calendar jobs predate status tracking. Read the authoritative
  // request state so existing subscriptions update without a data migration,
  // and changing one sibling's request leaves the other jobs untouched.
  const requests = await loadRequests(account.id);
  const pages = await feedPages(account);
  const byJob = new Map(requests.map(row => [calendarRequestId(row), row]));
  const cache = new Map();
  const owners = new Map();
  for (const job of jobs) owners.set(job, await ownerSlugForJob(account, job, byJob.get(job.id), pages, cache));
  const page = pages.find((item) => item.slug === hit.slug);
  const mine = hit.all ? jobs : jobsForFeed(jobs, hit.slug, account.slug, (job) => owners.get(job) || "");
  const visible = mine.flatMap(job => {
    if (job.source !== "book") return [job];
    const row = byJob.get(job.id);
    if (row && row.status === "cancelled") return [];
    return [{ ...job, status: row?.status || "new", sequence: row?.publicEvent?.sequence || row?.invite?.sequence || 0, manageUrl:row?.actionToken ? siteOrigin(process.env.PUBLIC_ORIGIN)+"/?jobs=1" : "" }];
  });
  const name = hit.all ? "All kids' jobs" : (page ? calendarTitle(page.kid, page.business) : "Hustle Jobs");
  return calendarResponse(200, jobsToIcs(visible, Date.now(), tzOf(account), name));
}

function clientIp(req) {
  const h = (req && req.headers) || {};
  const fwd = h["x-forwarded-for"] || h["X-Forwarded-For"] || "";
  return String(fwd).split(",")[0].trim().slice(0, 80) || String(h["x-real-ip"] || "local").slice(0, 80);
}
// Abuse counters. Each lives under counters/<UTC day or hour>/..., so the daily
// sweep can delete every bucket older than yesterday without reading them.
// Only a hash of the address is ever stored.
function counterKey(kind, who, bucket = new Date().toISOString().slice(0, 10)) {
  return "counters/" + bucket + "/" + kind + "-" + sha(who + "|" + bucket);
}
async function bumpIp(ip) {
  const key = counterKey("book", ip);
  const n = Number((await (await store()).get(key)) || 0) + 1;
  await (await store()).put(key, String(n));
  return n;
}
// A school, library or apartment building shares one address, so every limit
// per address has to fit a full classroom: about 30 kids, or 30 parents at an
// open house, in one hour. The tighter limits sit on the thing being protected:
// one inbox, one page, one account, one sign-in code, or one browser tab.
const EMAILS_PER_ADDRESS = 60;
const IP_LIMIT = 60;
const PAGE_IP_LIMIT = 12;
const CODE_MISS_LIMIT = 300;
// Family plan ceiling: far above any real family, low enough that one free
// account cannot be used to park hundreds of 2 MB pages.
export const MAX_PAGES_PER_ACCOUNT = 20;
const MIN_FORM_MS = 2500;

function contactEmail(value) {
  const m = String(value || "").match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  return m ? m[0].toLowerCase() : "";
}
function contactPhone(value) {
  // Drop any email first, so "name2@example.com, 402-555-0199" does not
  // treat the 2 in the address as part of the phone.
  const rest = String(value || "").replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, " ");
  const digits = rest.replace(/\D/g, "");
  if (digits.length < 10 || digits.length > 15) return "";
  return digits.length === 10 ? "1" + digits : digits;
}
function mailEscape(value) {
  return String(value || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function pngResponse(buf) {
  return { status: 200, headers: { "content-type": "image/png", "cache-control": "public, max-age=300", "x-content-type-options": "nosniff" }, body: buf };
}

// A PNG wrapped as a .ico so browsers that request /favicon.ico get a real icon.
function icoFromPng(png) {
  const header = Buffer.alloc(22);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(1, 4);
  header[6] = 32;
  header[7] = 32;
  header.writeUInt16LE(1, 10);
  header.writeUInt16LE(32, 12);
  header.writeUInt32LE(png.length, 14);
  header.writeUInt32LE(22, 18);
  return Buffer.concat([header, png]);
}

const HOME_ORIGIN = "https://hustlebuilder.org";
function siteOrigin(origin) {
  return String(origin || HOME_ORIGIN).replace(/\/$/, "") || HOME_ORIGIN;
}
const AI_CRAWLERS = [
  "GPTBot", "ChatGPT-User", "OAI-SearchBot",
  "ClaudeBot", "Claude-Web", "anthropic-ai",
  "CCBot", "Google-Extended", "Bytespider",
  "PerplexityBot", "Amazonbot", "Applebot-Extended",
  "Meta-ExternalAgent", "Meta-ExternalFetcher",
  "Diffbot", "Omgilibot", "cohere-ai",
  "AI2Bot", "ImagesiftBot", "YouBot", "Scrapy"
];
function robotsTxt(origin) {
  const base = siteOrigin(origin);
  const blocks = AI_CRAWLERS.map((bot) => `User-agent: ${bot}\nDisallow: /\n`).join("\n");
  return blocks + "\nUser-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /admin\n\nSitemap: " + base + "/sitemap.xml\n";
}
async function sitemapXml(origin) {
  const base = siteOrigin(origin);
  const urls = [base + "/", base + "/parents", base + "/terms", base + "/privacy", base + "/security", base + "/retention"];
  try {
    const keys = await (await store()).list("pages/");
    for (const key of keys) {
      if (!String(key).endsWith(".json")) continue;
      const meta = await readJson(key);
      const slug = meta && meta.slug;
      if (!meta || meta.indexable !== true) continue;
      if (meta.status === "down" || meta.status === "review") continue;
      if (!/^[a-z0-9][a-z0-9-]{1,40}$/.test(String(slug || ""))) continue;
      urls.push(base + "/" + slug);
    }
  } catch { /* an empty sitemap still lists the public pages */ }
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` + urls.map((loc) => `  <url><loc>${mailEscape(loc)}</loc></url>`).join("\n") + "\n</urlset>\n";
  return body;
}
function textFile(body, type) {
  return { status: 200, headers: { "content-type": type, "cache-control": "public, max-age=300", "x-content-type-options": "nosniff" }, body };
}

const ASK_MS = 7 * 24 * 60 * 60 * 1000;
const DRAFT_MS = 90 * 24 * 60 * 60 * 1000;
const DRAFT_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

function draftCode() {
  const bytes = randomBytes(8);
  return Array.from(bytes, (b) => DRAFT_ALPHABET[b % DRAFT_ALPHABET.length]).join("");
}
async function notifyNeighbor({ origin, reply, fields, account, requestId, slug, event, venmo }) {
  const rows=await loadRequests(account.id),row=rows.find(r=>r.id===requestId);
  if (!row) return;
  await ensureBookingLink(row, account);
  await saveRequests(account.id, rows);
  const url = bookingUrl(row, origin);
  const legacyCancel = (origin || "") + "/api/cancel/" + row.cancelToken;

  const support = supportReply();
  const unread = support ? "" : "Replies to this email aren't read. The family will confirm with you.";
  const identity = bookingIdentity(row);
  const add = eventMailBits(origin, row.publicEvent || event);
  const text = [
    "Hi " + fields.name + ",",
    "",
    "We got your request for " + (fields.service || "a job") + (fields.when ? " on " + fields.when : "") + ".",
    identity,
    add.text || "Nothing is booked yet. The family will confirm with you.",
    "",
    venmo && venmo.text,
    "View, reschedule, or cancel your booking:",
    url,
    "Cancel this request: " + legacyCancel,
    "",
    "Make one for your kid, free for 14 days: https://hustlebuilder.org/?for=parents" + (slug ? "&ref=" + slug : ""),
    "",
    unread
  ].filter(Boolean).join("\n");
  const htmlMail = "<div style=\"font:18px/1.45 system-ui,sans-serif;color:#1d2226\">"
    + "<p>Hi " + mailEscape(fields.name) + ",</p>"
    + "<p>We got your request for <b>" + mailEscape(fields.service || "a job") + "</b>"
    + (fields.when ? " on " + mailEscape(fields.when) : "") + ".</p>"
    + (identity ? "<p>" + mailEscape(identity) + "</p>" : "")
    + (add.html || "<p>Nothing is booked yet. The family will confirm with you.</p>")
    + (venmo && venmo.html || "")
    + "<p><a href=\"" + mailEscape(url) + "\">Manage booking</a></p>"
    + "<p><a href=\"https://hustlebuilder.org/?for=parents" + (slug ? "&amp;ref=" + mailEscape(slug) : "") + "\">Make one for your kid, free for 14 days</a></p>"
    + (unread ? "<p>" + mailEscape(unread) + "</p>" : "")
    + "</div>";
  await sendMail({ to: reply, ownerId:account.id, replyTo: support, subject: "We got your request", text, html: htmlMail });
}

// Customer links grant access to this booking only, never to the parent account.
function bookingUrl(row, origin) { return siteOrigin(origin) + "/api/booking/" + row.cancelToken; }
function manageBits(row, origin) {
  if (!row.cancelToken) return {text:"",html:""};
  const url=bookingUrl(row,origin);
  return {text:"Manage booking: " + url + "\n",html:'<p><a href="'+mailEscape(url)+'">Manage booking</a></p>'};
}
async function ensureBookingLink(row,account) {
  if (!row.cancelToken) row.cancelToken=rand(18);
  const key="cancels/"+row.cancelToken+".json";
  const previous=await readJson(key);
  await writeJson(key,{...previous, accountId:account.id,requestId:row.id,parentEmail:account.email,
    customer:row.firstName,service:row.service,when:row.when,used:row.status==="cancelled",
    createdAt:row.createdAt,expiresAt:bookingExpiry(row),retentionVersion:2});
}
async function customerBooking(token) {
  const rec=await activeCancel(token);
  if (!rec?.accountId || !rec.requestId) return null;
  const account=await readJson("accounts/"+rec.accountId+".json");
  const rows=account?await loadRequests(account.id):[];
  const row=rows.find(r=>r.id===rec.requestId && r.cancelToken===token);
  return row?{account,rows,row}:null;
}
function parentUnread(row) {
  const thread=Array.isArray(row.thread)?row.thread:[];
  const index=row.parentReadMessageId?thread.findIndex(message=>message.id===row.parentReadMessageId):-1;
  return thread.slice(index+1).filter(message=>message.author==='customer').length;
}
async function neighborNotice(account,row,origin,{parent=false,subject,lead}) {
  const to=parent?account.email:contactEmail(row.fields?.contact);
  if(!to)return {ok:false};
  const url=parent?siteOrigin(origin)+'/api/job/'+row.actionToken:bookingUrl(row,origin);
  const label=parent?'Review and reply privately':row.kind==='inquiry'?'Read the private conversation':'Manage booking';
  return sendMail({to,ownerId:account.id,expiresAt:bookingExpiry(row),replyTo:supportReply(),forParent:parent,origin,subject,
    text:lead+'\n\n'+label+': '+url+'\n\nKeep this link private. It opens only this request.',
    html:'<p>'+mailEscape(lead)+'</p><p><a href="'+mailEscape(url)+'">'+label+'</a></p><p>Keep this link private. It opens only this request.</p>'});
}
async function sendJobQuote(account,row,body,origin) {
  if(row.kind==='inquiry'||['done','cancelled','held'].includes(row.status))return {status:409,error:'status',message:'A quote can only be sent for an active booking request.'};
  if(!contactEmail(row.fields?.contact))return {status:409,error:'email',message:'Online quote acceptance needs a customer email address. Agree on this phone-only request directly with the customer.'};
  const id=operationId(body.requestId),parsed=parseQuote(body);
  if(!id)return {status:400,error:'request-id',message:'Reload the page before sending this quote.'};
  if(parsed.error)return {status:400,...parsed};
  const fingerprint=sha(JSON.stringify(parsed));
  if(row.quote?.requestId===id)return row.quote.fingerprint===fingerprint?{ok:true,message:'This quote was already sent.'}:{status:409,error:'request-id',message:'This send request has already been used. Reload and review the latest quote.'};
  const previousRevision=Number(row.quote?.revision||0);
  if(!/^\d+$/.test(String(body.baseRevision??''))||Number(body.baseRevision)!==previousRevision)return {status:409,error:'quote-revision',message:'The quote has changed. Reload and review the latest revision before sending.'};
  if(await countKey(counterKey('quote',row.id),12))return {status:429,error:'limit',message:'The daily quote limit has been reached. Try again tomorrow.'};
  if(quoteAccepted(row))row.previousAcceptedQuote={...row.quote};
  row.quote={...parsed,revision:previousRevision+1,createdAt:new Date().toISOString(),acceptedAt:null,acceptedRevision:null,requestId:id,fingerprint};
  await neighborNotice(account,row,origin,{subject:'Please review your job quote',lead:'The parent sent revision '+row.quote.revision+' of your job quote for '+row.service+'. Final price per visit: '+money(row.quote.totalCents)+'. Review the included work, equipment, and price, then accept or ask a question. This does not confirm an appointment.'});
  return {ok:true,message:'Quote sent. The customer must accept this revision before you confirm or finish the job.'};
}
async function acceptJobQuote(account,row,body,origin) {
  if(row.kind==='inquiry'||['done','cancelled','held'].includes(row.status))return {status:409,error:'status',message:'This request cannot accept a new quote.'};
  if(!row.quote||!/^\d+$/.test(String(body.revision??''))||Number(body.revision)!==row.quote.revision)return {status:409,error:'quote-revision',message:'The quote has changed. Read the latest revision below before accepting.'};
  if(body.accept!=='yes')return {status:400,error:'agreement',message:'Tick the agreement box to accept the included work and final price.'};
  if(quoteAccepted(row))return {ok:true,message:'You already accepted this quote revision.'};
  row.quote.acceptedAt=new Date().toISOString();row.quote.acceptedRevision=row.quote.revision;
  await neighborNotice(account,row,origin,{parent:true,subject:'Your customer accepted the quote',lead:(row.firstName||'Your customer')+' accepted revision '+row.quote.revision+' for '+row.service+' at '+money(row.quote.totalCents)+' per visit. Appointment approval is still managed separately.'});
  return {ok:true,message:'Quote accepted. The parent still confirms the appointment or repeating schedule separately.'};
}
async function appendPrivateMessage(account,row,body,origin,author,ip) {
  if(row.status==='held')return {status:402,error:'held',message:'This request is waiting for the parent to unlock it before messages can be exchanged.'};
  if(row.kind==='inquiry'&&row.status==='closed')return {status:409,error:'closed',message:'This question is closed. Start a new request from the business page.'};
  const parsed=parseMessage(body);if(parsed.error)return {status:400,...parsed};
  const thread=row.thread||[],previous=thread.find(message=>message.id===parsed.id);
  if(previous)return previous.author===author&&previous.text===parsed.text?{ok:true,message:'This message was already sent.'}:{status:409,error:'request-id',message:'This send request has already been used. Reload before sending a new message.'};
  if(thread.length>=40)return {status:409,error:'limit',message:'This conversation has reached its 40-message limit.'};
  if(await countKey(counterKey('thread',row.id+'|'+author),10)||await countKey(counterKey('thread-ip',ip),240))return {status:429,error:'limit',message:'The daily message limit has been reached. Try again tomorrow.'};
  const blocked=wordHits(parsed.text).block;if(blocked)return {status:400,error:'moderation',message:'Please remove the blocked word before sending your message.'};
  row.thread=[...thread,{...parsed,author,at:new Date().toISOString()}];
  const parent=author==='customer';
  await neighborNotice(account,row,origin,{parent,subject:parent?'A customer has a question':'The parent replied to your question',lead:parent?'A customer sent a private question about '+(row.business||row.service)+'. Open the request to read and reply.':'The parent has replied privately about '+(row.business||row.service)+'. Read the reply using your private link. Messages do not change an appointment or price agreement.'});
  return {ok:true,message:parent?'Question sent to the parent. Keep this private link to read the reply.':contactEmail(row.fields?.contact)?'Private reply sent to the customer.':'Reply saved on the private booking page. Contact this phone-only customer directly to let them know.'};
}
function inquiryForm(slug,names,message='',status=200) {
  return shell(status,'Ask the parent',`<p><a href="/${mailEscape(slug)}">Back to ${mailEscape(names.biz||'the business')}</a></p><h1>Ask the parent</h1><p>Ask about the work, equipment, price, or timing before booking. This sends a private question to the parent. It does not create a job or a calendar appointment.</p>${message?'<p role="alert">'+mailEscape(message)+'</p>':''}<form method="post"><input type="hidden" name="requestId" value="${rand(16)}"><input type="hidden" name="startedAt" value="${Date.now()}"><div hidden><label>Leave empty<input type="text" name="company" tabindex="-1" autocomplete="off"></label></div><label>Your first name<input type="text" name="name" maxlength="60" autocomplete="given-name" required></label><label>Your email<input type="email" name="email" maxlength="80" autocomplete="email" required></label><label>Your question<textarea name="text" maxlength="1200" required></textarea></label><p>The parent can reply through a private link. Do not include children’s personal contact details. We retain the question and replies for about 30 days.</p><button type="submit">Send question to parent</button></form>`);
}
function bookingPage(token,row,account,origin,message="",errorStatus=200) {
  if(!row)return shell(404,"This link is finished","<h1>This link is finished</h1><p>This booking is no longer stored.</p>");
  if(row.kind==='inquiry')return shell(errorStatus,'Your private question',`<h1>${mailEscape(row.business||'Your private question')}</h1><p><b>${row.status==='closed'?'Question closed':'Question sent to the parent'}</b></p><p>This conversation has not booked a job. No calendar appointment was created.</p>${message?'<p role="status">'+mailEscape(message)+'</p>':''}${threadMarkup(row,{requestId:rand(16)})}<p><a href="/${mailEscape(row.slug)}">Visit the business to request a job</a></p><p>Keep this link private. It opens only this conversation.</p>`);
  const terminal=["cancelled","done"].includes(row.status);
  const status={new:"Requested — awaiting family confirmation",held:"Requested — awaiting family confirmation",confirmed:"Confirmed",cancelled:"Cancelled",done:"Completed"}[row.status]||"Requested";
  const base="/api/booking/"+token;
  const tomorrow=new Date(Date.now()+864e5);
  const min=wallIn(tomorrow,tzOf(account)).slice(0,10)+"T00:00";
  const max=wallIn(Date.now()+120*864e5,tzOf(account)).slice(0,10)+"T23:59";
  const inner=`<h1>${mailEscape(row.business||row.service||"Your booking")}</h1>
${row.business&&row.business!==row.service?`<p>${mailEscape(row.service||"A job")}</p>`:""}<p><b>Status: ${mailEscape(status)}</b></p>
<p>${mailEscape(row.when||row.invite?.start||"")} (${mailEscape(tzOf(account))})</p>
${row.series?`<p>Visit ${Number(row.series.index)} of ${Number(row.series.total)} in your approved repeating schedule. Changes to this visit leave the other visits in place.</p>`:""}
${message?`<p role="status"><b>${mailEscape(message)}</b></p>`:""}
${row.status==="cancelled"?"<p>This booking will not go ahead. The cancellation has been recorded.</p>":""}
${quoteMarkup(row)}
${row.status==="held"?"":threadMarkup(row,{requestId:rand(16)})}
${row.reschedule?`<p>A change to <b>${mailEscape(row.reschedule.when)}</b> is waiting for the parent’s approval. Your current appointment stays in place until they approve.</p>`:""}
${row.status==="confirmed"&&row.invite?`<p><a class="hb-btn" href="${base}/calendar.ics">Open calendar invitation</a></p><p>Use the invitation in your confirmation email to keep calendar updates connected. A separately imported copy may need manual cleanup.</p>`:""}
${!terminal?`${!row.reschedule?`<h2>Request another time</h2><form method="post" action="${base}"><input type="hidden" name="action" value="reschedule"><label>New date and time (${mailEscape(tzOf(account))})<input type="datetime-local" name="start" min="${min}" max="${max}" required></label><p>The parent must approve. Your current appointment stays in place until then.</p><button type="submit">Request new time</button></form>`:""}
<h2>Cancel</h2><form method="post" action="/api/cancel/${token}"><p>This cancels the request or confirmed appointment and tells the family.</p><button type="submit" class="alt">Cancel this request</button></form>`:""}
${row.series?`<form method="post" action="${base}"><input type="hidden" name="action" value="cancel-series"><p>Cancel all future, uncompleted visits in this repeating schedule. Completed visits and other bookings stay as they are.</p><button type="submit" class="alt">Cancel remaining visits</button></form>`:""}
${row.slug?`<p><a href="/${mailEscape(row.slug)}">Visit the business or request another job</a></p>`:""}
<p>Declining an invitation or deleting a calendar copy does not cancel this booking. Use this page to cancel or request changes.</p>`;
  return shell(errorStatus,"Manage booking",inner);
}
function bookingInvitation(row,account,origin,customer=false,method="REQUEST") {
  const invite=row.invite;
  if(!invite?.uid)return "";
  const url=customer?bookingUrl(row,origin):siteOrigin(origin)+"/api/job/"+row.actionToken;
  const summary=inviteSummary(row.kid,row.service,row.firstName);
  return bookingInviteIcs({id:invite.uid.replace(/@hustlebuilder\.org$/,""),start:invite.start,tz:invite.tz,
    summary,location:customer?(method==="CANCEL"?"":publicText(row.address||"")):row.address||"",
    description:customer?((method==="CANCEL"?"Cancelled.":"Confirmed.")+"\nUse Manage booking to cancel or request another time. Declining or deleting a calendar copy does not cancel the booking.\nManage booking: "+url):[invite.description,"Manage booking: "+url].filter(Boolean).join("\n"),
    attendee:customer?contactEmail(row.fields?.contact):account.email,sequence:Number(invite.sequence||0),method,
    confirmed:row.status==="confirmed"||row.status==="done",url});
}
function notificationMessage(row) {
  return contactEmail(row.fields?.contact)?"Saved. Email notices queued for the parent and customer.":"Saved. Parent email notice queued. Contact this phone-only customer directly by call or text.";
}
async function bookingNotices(account,row,origin,kind,extra="") {
  const manage=manageBits(row,origin),parentUrl=siteOrigin(origin)+"/api/job/"+row.actionToken;
  const lead=kind==="confirmed"?"Your booking is confirmed":kind==="rescheduled"?"Your booking time has changed":kind==="declined"?"The requested time change was declined":"Your booking has been cancelled";
  const detail=([row.kid,row.business].filter(Boolean).join(" · ")||"Your booking")+" · "+(row.service||"Your booking")+(row.when?" · "+row.when+" ("+tzOf(account)+")":"")+(row.series?" · Visit "+row.series.index+" of "+row.series.total:"")+". "+extra;
  const customer=contactEmail(row.fields?.contact);
  const parentIcs=kind==="cancelled"?takeCancelIcs(row):["confirmed","rescheduled"].includes(kind)?bookingInvitation(row,account,origin):"";
  const customerIcs=kind==="cancelled"?(row.customerInviteSent?bookingInvitation(row,account,origin,true,"CANCEL"):""):["confirmed","rescheduled"].includes(kind)?bookingInvitation(row,account,origin,true):"";
  const parentLead=kind==="cancelled"?(row.cancelledBy==="customer"?"A neighbor cancelled":"Booking cancelled: "+(row.service||"a job")):kind==="confirmed"?"Booking confirmed: "+row.service:kind==="rescheduled"?"Booking rescheduled: "+row.service:"Time change declined: "+row.service;
  const calendarNote=kind==="cancelled"?"This booking will not go ahead. Your family calendar updates when your calendar app refreshes.":kind==="declined"?"Your original appointment remains in place.":"This job is confirmed. Calendar updates use the same appointment.";
  const phone=customer?"":" Contact this phone-only customer directly by call or text.";
  await sendMail({to:account.email,ownerId:account.id,replyTo:supportReply(),forParent:true,origin,subject:parentLead,
    text:(row.firstName||"Neighbor")+" · "+detail+"\n\n"+calendarNote+phone+"\nManage booking: "+parentUrl,
    html:'<p>'+mailEscape((row.firstName||'Neighbor')+' · '+detail)+'</p><p>'+mailEscape(calendarNote+phone)+'</p><p><a href="'+mailEscape(parentUrl)+'">Manage booking</a></p>',ics:parentIcs});
  if(customer && customer!==String(account.email||"").toLowerCase()) {
    const calendarAdvice=kind==="cancelled"?"A linked invitation can update through this cancellation notice. Please remove any separately saved calendar copy.":calendarNote;
    const pay=kind==="confirmed"?venmoBits(account,row,{afterJob:false}):{text:"",html:""};
    await sendMail({to:customer,ownerId:account.id,replyTo:supportReply(),subject:lead,
      text:detail+"\n\n"+calendarAdvice+"\n\n"+pay.text+manage.text,
      html:'<div style="font:18px/1.45 system-ui,sans-serif"><p>'+mailEscape(detail)+'</p><p>'+mailEscape(calendarAdvice)+'</p>'+pay.html+manage.html+'</div>',ics:customerIcs});
    if(customerIcs&&kind!=="cancelled")row.customerInviteSent=true;
  }
}
async function syncBookingEvent(row,account,origin) {
  if(!row.invite)return;
  row.invite.sequence=Math.max(Number(row.invite.sequence||0),Number(row.publicEvent?.sequence||0))+1;
  row.invite.summary=inviteSummary(row.kid,row.service,row.firstName);
  if(!row.eventToken)await savePublicEvent(row,account,origin);
  if(row.publicEvent){
    const event=row.publicEvent;
    Object.assign(event,{start:row.invite.start,sequence:row.invite.sequence,confirmed:row.status==="confirmed"||row.status==="done",
      summary:eventTitle(row.kid,row.service,row.firstName,row.status==="confirmed"||row.status==="done"),manageUrl:bookingUrl(row,origin)});
    event.details=(event.confirmed?"Confirmed.":"Requested. Not confirmed yet.")+"\nManage booking: "+event.manageUrl;
    event.expiresAt=Math.max(bookingExpiry(event,60),bookingExpiry(row,60));
    await writeJson("events/"+row.eventToken+".json",event);
  }
  const jobs=await loadJobs(account.id,tzOf(account));
  const id=calendarRequestId(row),job=jobs.find(j=>j.id===id);
  if(job)job.start=row.invite.start;
  if(row.calJob)row.calJob.start=row.invite.start;
  await saveJobs(account.id,jobs,tzOf(account));
  await ensureBookingLink(row,account);
}
async function cancelBooking(account,row,origin,by) {
  row.status="cancelled";row.cancelledBy=by;row.cancelledAt=new Date().toISOString();
  row.reschedule=null;row.cancelRequestedAt=null;
  await bookingNotices(account,row,origin,"cancelled",by==="customer"?"Cancelled by the customer.":"Cancelled by the family.");
  await removeCalendarRequest(account.id,row);await dropPublicEvent(row);await ensureBookingLink(row,account);
}

function repeatOffer(row) {
  return !row.series && ["new","confirmed"].includes(row.status) && row.invite?.start ? recurrenceHint(row) : null;
}
function visitWhen(start,account) {
  return new Intl.DateTimeFormat("en-US",{timeZone:tzOf(account),weekday:"short",month:"long",day:"numeric",year:"numeric",hour:"numeric",minute:"2-digit"}).format(new Date(jobInstant(start,tzOf(account))));
}
function parentVisitNote(row) {
  const fields=row.fields||{};
  return [
    fields.size?"Size: "+fields.size:"",
    fields.freq?"How often: "+fields.freq:"",
    fields.note?"Note: "+fields.note:"",
    fields.petKind?"Pet: "+fields.petKind+(fields.petCount?" x"+fields.petCount:""):fields.petCount?"Pet count: "+fields.petCount:"",
    fields.petNames?"Pet names: "+fields.petNames:"",
    fields.petSize?"Dog size: "+fields.petSize:"",
    fields.dayPart?"Time of day: "+fields.dayPart:"",
    fields.awayFrom||fields.awayTo?"Away: "+(fields.awayFrom||"?")+" to "+(fields.awayTo||"?"):"",
    fields.access?"Access, parent only: "+fields.access:""
  ].filter(Boolean).join("\n");
}
async function approveSeries(account,rows,row,body,origin) {
  // The first approval owns the schedule; retries cannot create more visits.
  if(row.series)return {ok:true,total:row.series.total,repeated:true};
  if(row.quote&&!quoteAccepted(row))return {error:'quote',message:'The customer must accept the current quote before you approve repeating visits.',status:409};
  if(!repeatOffer(row))return {error:"recurrence",message:"This request does not have an approvable repeating schedule.",status:409};
  if(row.reschedule)return {error:"reschedule",message:"Resolve the requested time change before approving repeating visits.",status:409};
  if(body.start!==row.invite.start)return {error:"stale",message:"The first appointment has changed. Refresh and review the schedule again.",status:409};
  if(onBreak(account)||trialOver(account))return {error:"plan",message:"A parent must choose a plan before adding more visits.",status:409};
  const plan=recurrencePlan(row,{count:Number(body.count),tz:tzOf(account)});
  if(!plan||plan.error)return {error:plan?.error||"recurrence",message:plan?.message||"Agree on the schedule before approving visits.",status:400};
  const jobs=await loadJobs(account.id,tzOf(account));
  if(jobs.length+plan.count-1>200)return {error:"capacity",message:"These visits would exceed the family calendar’s 200-job limit. Choose fewer visits or try again after older entries expire.",status:409};
  const seriesId=rand(16),createdAt=new Date().toISOString(),visits=[row];
  for(let i=1;i<plan.starts.length;i++){
    const start=plan.starts[i],id="r"+rand(8),jobId="b"+rand(8),actionToken=rand(12),when=visitWhen(start,account);
    const visit={id,actionToken,slug:row.slug,gearBusinessId:row.gearBusinessId,parentEmail:account.email,replyTo:row.replyTo,firstName:row.firstName,kid:row.kid,business:row.business,service:row.service,when,address:row.address,status:"confirmed",fields:{...row.fields,when,start},...(row.quote?{quote:structuredClone(row.quote)}:{}),createdAt,calendarJobId:jobId,
      invite:{uid:jobId+"@hustlebuilder.org",start,tz:tzOf(account),sequence:0,summary:inviteSummary(row.kid,row.service,row.firstName),location:row.address,description:row.invite.description,attendee:account.email}};
    // Rebuild parent-only details from the request fields, so care instructions
    // survive without inheriting the original visit's action or calendar links.
    const note=parentVisitNote(visit);
    visit.invite.description=["Approved repeating visit.",note,"Manage booking: "+siteOrigin(origin)+"/api/job/"+actionToken].filter(Boolean).join("\n");
    jobs.push({id:jobId,source:"book",start,slug:row.slug||"",kid:visit.kid,business:visit.business||"",service:visit.service,customer:visit.firstName,address:visit.address,note,createdAt});
    await (await store()).put("jobact/"+actionToken,account.id+":"+id);
    rows.push(visit);visits.push(visit);
  }
  await saveJobs(account.id,jobs,tzOf(account));
  for(let i=0;i<visits.length;i++){
    const visit=visits[i];visit.status="confirmed";visit.reschedule=null;visit.cancelRequestedAt=null;
    visit.series={id:seriesId,index:i+1,total:plan.count,kind:plan.kind};
    await ensureBookingLink(visit,account);await syncBookingEvent(visit,account,origin);
    await bookingNotices(account,visit,origin,"confirmed","The parent approved this repeating schedule. Each visit can be managed separately; Manage booking also lets you cancel the remaining visits.");
  }
  return {ok:true,total:visits.length};
}
async function cancelSeries(account,rows,row,origin,by) {
  if(!row.series?.id)return {error:"series",message:"This booking is not part of a repeating schedule.",status:409};
  const remaining=rows.filter(r=>r.series?.id===row.series.id && r.slug===row.slug && ["new","confirmed"].includes(r.status) && jobInstant(r.invite?.start,tzOf(account))>Date.now());
  for(const visit of remaining)await cancelBooking(account,visit,origin,by);
  return {ok:true,cancelled:remaining.length};
}

function clipDraft(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const raw = JSON.stringify(value);
  if (raw.length > 900000) return { error: "big" };
  return { draft: value, raw };
}
function askNames(body) {
  const src = body && body.draft && typeof body.draft === "object" && !Array.isArray(body.draft) ? body.draft : {};
  const clip = (v) => String(v || "").replace(/[\r\n]+/g, " ").trim();
  return { first: clip(body && (body.first || src.first)).slice(0, 40), biz: clip(body && (body.biz || body.bizName || src.bizName || src.biz)).slice(0, 80) };
}
async function dropAsk(token, rec) {
  await (await store()).del("asks/" + token + ".json");
  if (rec && rec.email) await (await store()).del("askby/" + sha(rec.email) + "/" + token);
}
async function readAsk(token) {
  const rec = await readJson("asks/" + token + ".json");
  if (!rec) return null;
  if (!(Date.parse(rec.expires) > Date.now())) {
    await dropAsk(token, rec);
    return null;
  }
  return rec;
}
async function countKey(key, limit) {
  const n = Number((await (await store()).get(key)) || 0) + 1;
  await (await store()).put(key, String(n));
  return n > limit;
}

const FUNNEL_EVENTS = ["draft_started", "parent_invited", "parent_verified", "check_started", "check_passed", "published", "checkout_started", "plan_paid", "booking_sent", "ref_visit"];
function funnelDay(ts = Date.now()) {
  return new Date(ts).toISOString().slice(0, 10);
}
async function noteFunnel(event) {
  if (!FUNNEL_EVENTS.includes(event)) return;
  const key = "funnel/" + funnelDay() + "/" + event;
  const n = Number((await (await store()).get(key)) || 0) + 1;
  await (await store()).put(key, String(n));
}
async function funnelTotals(days) {
  const totals = Object.fromEntries(FUNNEL_EVENTS.map((event) => [event, 0]));
  for (let i = 0; i < days; i++) {
    const day = funnelDay(Date.now() - i * 864e5);
    for (const event of FUNNEL_EVENTS) totals[event] += Number((await (await store()).get("funnel/" + day + "/" + event)) || 0);
  }
  return totals;
}
const FUNNEL_LABELS = {
  draft_started: "Draft started",
  parent_invited: "Parent invited",
  parent_verified: "Parent verified",
  check_started: "Card verification started",
  check_passed: "Card verification completed",
  published: "Published",
  checkout_started: "Checkout started",
  plan_paid: "Plan paid",
  booking_sent: "Booking sent",
  ref_visit: "Referral visit"
};
async function funnelTable() {
  const week = await funnelTotals(7);
  const month = await funnelTotals(30);
  const rows = FUNNEL_EVENTS.map((event) => `<tr><td style="padding:6px 8px">${FUNNEL_LABELS[event]}</td><td style="padding:6px 8px">${week[event]}</td><td style="padding:6px 8px">${month[event]}</td></tr>`).join("");
  return `<h2 style="font-size:20px;margin:8px 0">Funnel</h2><p style="color:#5a6672;margin:0 0 8px">Totals only. No names, emails, or addresses.</p><table style="border-collapse:collapse;margin:0 0 18px"><thead><tr style="text-align:left"><th style="padding:6px 8px">Step</th><th style="padding:6px 8px">7 days</th><th style="padding:6px 8px">30 days</th></tr></thead><tbody>${rows}</tbody></table>`;
}

async function routeRequest(req) {
  const method = String(req.method || "GET").toUpperCase();
  let path = String(req.path || "/");
  const qMark = path.indexOf("?");
  if (qMark >= 0) path = path.slice(0, qMark);
  const origin = await publicOrigin(req.origin);
  if (method === "OPTIONS") return withCors({ status: 204, headers: {}, body: "" }, req.headers && req.headers.origin);
  if (method === "GET" || method === "HEAD") {
    const bare = path.replace(/^\/api\/site\//, "/");
    const maybeHead = (res) => method === "HEAD" ? { status: res.status, headers: res.headers, body: "" } : res;
    if (bare === "/robots.txt") return maybeHead(textFile(robotsTxt(origin), "text/plain; charset=utf-8"));
    if (bare === "/sitemap.xml") return maybeHead(textFile(await sitemapXml(origin), "application/xml; charset=utf-8"));
    if (bare === "/favicon.svg") {
      if (!cachedFaviconSvg) cachedFaviconSvg = globalThis.HB_FAVICON_SVG || await readFile(new URL("../../favicon.svg", import.meta.url), "utf8");
      return maybeHead({ status: 200, headers: { "content-type": "image/svg+xml", "cache-control": "public, max-age=86400", "x-content-type-options": "nosniff" }, body: cachedFaviconSvg });
    }
    if (bare === "/favicon.ico") return maybeHead({ status: 200, headers: { "content-type": "image/x-icon", "cache-control": "public, max-age=86400", "x-content-type-options": "nosniff" }, body: icoFromPng(iconPng(32, false)) });
    if (bare === "/apple-touch-icon.png") return maybeHead(pngResponse(iconPng(180, false)));
  }
  const route = path.startsWith("/api/") ? path.slice(5) : "";
  // /admin is a small operator site, not an API route. Vercel rewrites /admin
  // and /admin/* to /api/handler?hbpath=admin... (so they arrive as route
  // "admin..."), while the dev server passes the bare path through; meet both
  // shapes under one name.
  const adminRoute = route.startsWith("admin") ? route : (path === "/admin" || path.startsWith("/admin/") ? path.slice(1) : "");
  if (method === "GET" && /^(?:cal\/|calendar\/subscribe\/|event\/|booking\/|cancel\/|ask\/|renew\/|receipt\/)/i.test(route)) {
    if (!allowBurst("tokget", clientIp(req), 300)) return rateLimitedResp(req.headers && req.headers.origin);
  }

  if ((method === "GET" || method === "HEAD") && (route.startsWith("site/") || path.startsWith("/api/site/"))) {
    if (!allowBurst("site", clientIp(req), 300)) return rateLimitedResp(req.headers && req.headers.origin);
    const slug = decodeURIComponent((route || path.replace(/^\/api\//, "")).slice(5));
    const page = await serveSlug(slug, { method, headers: req.headers || {} }, req.origin);
    if (method === "HEAD" && page) {
      delete page.viewEvent;
      page.body = "";
    }
    return withCors(page, req.headers && req.headers.origin);
  }

  const calFeed = route.match(/^cal\/([a-f0-9]{32,128})\.ics$/i);
  if (method === "GET" && calFeed) {
    return withCors(await serveCalendar(calFeed[1].toLowerCase()), req.headers && req.headers.origin);
  }
  const subscribePath = route.startsWith("calendar/subscribe/") ? route : (path.startsWith("/calendar/subscribe/") ? path.slice(1) : "");
  const subscribe = subscribePath.match(/^calendar\/subscribe\/([a-f0-9]{32,128})$/i);
  if (method === "GET" && subscribe) {
    const subToken = subscribe[1].toLowerCase();
    const account = await accountByCalToken(subToken);
    const hit = account && feedForToken(account, subToken);
    if (!account || !hit) return shell(404, "Calendar link finished", "<h1>That calendar link is finished</h1><p>Ask the family for a new subscribe link from the account screen.</p>");
    const pages = await feedPages(account);
    const page = pages.find((item) => item.slug === hit.slug);
    const calName = hit.all ? "All kids' jobs" : (page ? calendarTitle(page.kid, page.business) : "Hustle Jobs");
    const links = feedLinks(origin, hit.token);
    const intro = hit.all
      ? "Subscribe once. Bookings for every kid show up here. Each kid also keeps a separate link."
      : "Subscribe once. New and confirmed bookings for this kid show up on their own. Each kid has a separate link.";
    return shell(200, "Add " + calName, `<h1>Add ${mailEscape(calName)}</h1>
<p>${mailEscape(intro)}</p>
<p><a class="hb-btn" style="display:block;text-align:center" href="${mailEscape(links.calWebcal)}">Subscribe in Apple Calendar</a></p>
<p><a class="hb-btn" style="display:block;text-align:center" href="${mailEscape(links.calGoogle)}">Subscribe in Google Calendar</a></p>
<h2>Apple Calendar (iPhone, iPad, or Mac)</h2>
<ol><li>Tap <b>Subscribe in Apple Calendar</b>.</li><li>Tap <b>Subscribe</b>.</li></ol>
<h2>Google Calendar &amp; Android</h2>
<ol><li>Tap <b>Subscribe in Google Calendar</b>.</li><li><b>On Android?</b> If the Google Calendar app doesn’t ask to add it, open this page in Chrome with <b>Desktop site</b> turned on — or copy the calendar feed link below and add it under <b>Other calendars → From URL</b> on a computer.</li><li>Once subscribed, new bookings appear on both web and Android (Google can take a few hours to refresh).</li></ol>
<p style="margin-top:14px"><label style="font-weight:700;display:block">Calendar feed link (.ics)<input type="text" readonly value="${mailEscape(links.calUrl)}" aria-label="Calendar feed link"></label></p>
<p style="font-size:14px;color:#53625A">Tap the box above to select and copy the link.</p>`);
  }
  const eventFile = route.match(/^event\/([a-f0-9]{32,80})\.ics$/i);
  if (method === "GET" && eventFile) {
    const rec = await readJson("events/" + eventFile[1].toLowerCase() + ".json");
    if (!rec || !rec.start) return json(404, { ok: false, error: "missing" });
    const expAt = typeof rec.expiresAt === "number" ? rec.expiresAt : Date.parse(rec.expiresAt);
    if (rec.expiresAt != null && Number.isFinite(expAt) && expAt <= Date.now()) return json(404, { ok: false, error: "missing" });
    const body = addEventIcs({ ...rec, id: rec.id || "event0", description: rec.details || (rec.confirmed ? "Confirmed." : "Requested. Not confirmed yet."), url:rec.manageUrl||"", location: publicText(rec.location || "") });
    if (!body) return json(404, { ok: false, error: "missing" });
    return {
      status: 200,
      headers: {
        "content-type": "text/calendar; charset=utf-8",
        "content-disposition": "inline; filename=\"booking.ics\"",
        "cache-control": "no-store",
        "x-content-type-options": "nosniff"
      },
      body
    };
  }

  const cardHit = route.match(/^card\/([a-z0-9][a-z0-9-]{1,40})\.png$/);
  if (method === "GET" && cardHit) {
    if (!allowBurst("card", clientIp(req), 240)) return rateLimitedResp(req.headers && req.headers.origin);
    const meta = await readJson("pages/" + cardHit[1] + ".json");
    const card = (meta && meta.card) || { title: cardHit[1], line: "Book a day", accent: "#CF4335" };
    return pngResponse(cardPng(card));
  }

  const qrHit = route.match(/^qr\/([a-z0-9][a-z0-9-]{1,40})\.png$/);
  if (method === "GET" && qrHit) {
    if (!allowBurst("qr", clientIp(req), 240)) return rateLimitedResp(req.headers && req.headers.origin);
    const buf = await QRCode.toBuffer((origin || "") + "/" + qrHit[1], { type: "png", width: 320, margin: 1, errorCorrectionLevel: "M" });
    return pngResponse(buf);
  }

  if (method === "GET" && route === "slug") {
    if (!allowBurst("slug", clientIp(req), 240)) return rateLimitedResp(req.headers && req.headers.origin);
    const name = String((req.query && req.query.get && req.query.get("name")) || "").trim().toLowerCase();
    const why = checkSlug(name);
    if (why) return withCors(json(200, { ok: true, available: false, message: why }), req.headers && req.headers.origin);
    const meta = await readJson("pages/" + name + ".json");
    const available = !meta;
    return withCors(json(200, { ok: true, available, message: available ? "That link is free." : "That link is taken. Try another." }), req.headers && req.headers.origin);
  }

  const askGet = route.match(/^ask\/([a-f0-9]{32,128})$/i);
  if (method === "GET" && askGet) {
    const rec = await readAsk(askGet[1]);
    if (!rec) return withCors(json(404, { ok: false, error: "missing" }), req.headers && req.headers.origin);
    return withCors(json(200, { ok: true, status: rec.status || "waiting", url: rec.url || "", expires: rec.expires }), req.headers && req.headers.origin);
  }

  const draftGet = route.match(/^draft\/([a-z0-9]{8})$/);
  if (method === "GET" && draftGet) {
    const rec = await readJson("drafts/" + draftGet[1] + ".json");
    const fresh = !!(rec && await draftFresh(draftGet[1], rec));
    if (rec && !fresh) await (await store()).del("drafts/" + draftGet[1] + ".json");
    const account = await accountFromRequest(req);
    // Wrong codes and someone else's code look the same, and both count, so
    // a signed-in parent cannot pull another family's draft into this browser.
    if (!fresh || !draftOwnedBy(rec, account, draftGet[1])) {
      if (await countKey(counterKey("codemiss", clientIp(req)), CODE_MISS_LIMIT)) return withCors(json(429, { ok: false, error: "limit" }), req.headers && req.headers.origin);
      return withCors(json(404, { ok: false, error: "missing" }), req.headers && req.headers.origin);
    }
    return withCors(json(200, { ok: true, code: draftGet[1], draft: rec.draft, updatedAt: rec.updatedAt, pageSlug: rec.pageSlug || "" }), req.headers && req.headers.origin);
  }

  const draftDel = route.match(/^draft\/([a-z0-9]{8})$/);
  if (method === "DELETE" && draftDel) {
    const account = await me();
    if (!account) return withCors(json(401, { ok: false, error: "auth" }), req.headers && req.headers.origin);
    const code = draftDel[1];
    const rec = await readJson("drafts/" + code + ".json");
    const inBuilds = !!(account.builds && account.builds[code]);
    if (!rec && !inBuilds) return withCors(json(404, { ok: false, error: "missing" }), req.headers && req.headers.origin);
    if (rec && !draftOwnedBy(rec, account, code)) return withCors(json(404, { ok: false, error: "missing" }), req.headers && req.headers.origin);
    const linkedSlug = String((rec && rec.pageSlug) || (account.builds && account.builds[code] && account.builds[code].slug) || "");
    if (linkedSlug && slugsOf(account).includes(linkedSlug)) {
      const meta = await readJson("pages/" + linkedSlug + ".json");
      if (meta && meta.status !== "offline") {
        return withCors(json(409, { ok: false, error: "published", message: "This build has a live page. Take the page offline first before removing it." }), req.headers && req.headers.origin);
      }
    }
    const s = await store();
    if (rec) await s.del("drafts/" + code + ".json");
    await s.del("draftby/" + account.id + "/" + code);
    if (account.builds && account.builds[code]) delete account.builds[code];
    if (account.draftCode === code) account.draftCode = "";
    await saveAccount(account);
    return withCors(json(200, { ok: true, code }), req.headers && req.headers.origin);
  }

  const bookingGet=route.match(/^(?:booking|cancel)\/([a-f0-9]{20,80})(\/calendar\.ics)?$/i);
  if(method==="GET"&&bookingGet){
    const hit=await customerBooking(bookingGet[1]);
    if(!hit)return bookingPage(bookingGet[1],null,null,origin);
    if(bookingGet[2]){
      if(hit.row.status!=="confirmed")return json(409,{ok:false,error:"status"});
      let ics=bookingInvitation(hit.row,hit.account,origin,true);
      if(!ics&&hit.row.invite&&hit.row.invite.start){
        const url=bookingUrl(hit.row,origin);
        ics=addEventIcs({id:String(hit.row.invite.uid||hit.row.id||"event").replace(/@hustlebuilder\.org$/,""),start:hit.row.invite.start,tz:hit.row.invite.tz||tzOf(hit.account),summary:inviteSummary(hit.row.kid,hit.row.service,hit.row.firstName),location:publicText(hit.row.address||""),description:"Confirmed.\nManage booking: "+url,url,confirmed:true,sequence:Number(hit.row.invite.sequence||0)});
      }
      if(!ics)return json(404,{ok:false,error:"missing"});
      return {...calendarResponse(200,ics),headers:{...calendarResponse(200,ics).headers,"content-disposition":'inline; filename="booking.ics"'}};
    }
    return bookingPage(bookingGet[1],hit.row,hit.account,origin);
  }

  const body = method === "GET" ? {} : parseBody(req.body);
  if (body === null) return withCors(json(400, { ok: false, error: "json" }), req.headers && req.headers.origin);

  async function me() {
    // The HttpOnly cookie is the primary credential now. The Bearer token is
    // still accepted so parents who signed in before cookies existed (token
    // in localStorage) are not logged out; the cookie wins when it resolves.
    return accountFromRequest(req);
  }

  if(route==='gear'&&(method==='GET'||method==='POST')){
    const account=await me();
    if(!account?.emailVerifiedAt)return json(401,{ok:false,error:'auth',message:'A verified parent must sign in to manage business gear.'});
    const options={origin,slug:method==='GET'?req.query?.get?.('slug'):body.slug,businessId:method==='GET'?(req.query?.get?.('businessId')||req.query?.get?.('business')):body.businessId,kid:method==='GET'?req.query?.get?.('kid'):body.kid};
    const result=method==='GET'?await getGear(account,options):await updateGearPreferences(account,{...options,milestoneEmails:body.milestoneEmails});
    return json(result.ok?200:result.status||400,result);
  }

  const inquiryRoute=route.match(/^inquiry\/([a-z0-9][a-z0-9-]{1,40})$/);
  if(inquiryRoute&&(method==='GET'||method==='POST')){
    let slug=inquiryRoute[1],meta=await readJson('pages/'+slug+'.json');
    const owner=meta?.accountId,seen=new Set([slug]);
    for(let hops=0;meta?.status==='redirect'&&hops<8;hops++){
      if(Date.parse(meta.until||'')<=Date.now()||checkSlug(meta.to)||seen.has(meta.to))return finishedPage('This business is not accepting questions right now.');
      slug=meta.to;seen.add(slug);meta=await readJson('pages/'+slug+'.json');
      if(meta?.accountId!==owner)return finishedPage('This business is not accepting questions right now.');
    }
    const account=meta?.accountId?await readJson('accounts/'+meta.accountId+'.json'):null;
    if(!account||meta.status!=='live'||onBreak(account)||trialOver(account))return shell(404,'Questions are paused','<h1>Questions are paused</h1><p>This business is not accepting new questions right now.</p>');
    const names=await siteNames(slug,meta);
    if(method==='GET')return inquiryForm(slug,names);
    const fail=(status,message,error='fields')=>body.json===true?json(status,{ok:false,error,message}):inquiryForm(slug,names,message,status);
    if(String(body.company||body.hp||'').trim())return body.json===true?json(200,{ok:true}):shell(200,'Question received','<h1>Question received</h1><p>Thank you.</p>');
    const id=operationId(body.requestId),email=emailOk(body.email),name=typeof body.name==='string'?body.name.trim():'';
    const parsed=parseMessage(body);
    if(!id||!email||!name||name.length>60||/[\r\n\x00-\x1f]/.test(name)||parsed.error)return fail(400,'Add your first name, a valid email, and a question up to 1,200 characters.');
    const payloadHash=sha(JSON.stringify({slug,email,name,text:parsed.text})),dedupe=sha('inquiry|'+slug+'|'+id);
    const prior=await readJson('bookingids/'+account.id+'/'+dedupe);
    if(prior){
      if(prior.payloadHash!==payloadHash)return fail(409,'This send request was already used. Reload before sending a different question.','request-id');
      const previous=(await loadRequests(account.id)).find(row=>row.id===prior.id&&row.kind==='inquiry');
      if(!previous)return fail(410,'This conversation is no longer stored. Reload to start a new question.','expired');
      return body.json===true?json(200,{ok:true,id:previous.id,manageUrl:bookingUrl(previous,origin),duplicate:true}):{...redirect(bookingUrl(previous,origin)),status:303};
    }
    const waited=body.t===undefined?Date.now()-Number(body.startedAt):Number(body.t);
    if(!Number.isFinite(waited)||waited<MIN_FORM_MS)return fail(400,'Wait a few seconds, then send your question.','fast');
    if(await countKey(counterKey('inquiry-ip',clientIp(req)),5)||await countKey(counterKey('inquiry-email',email),5)||await countKey(counterKey('inquiry-account',account.id),20))return fail(429,'The daily question limit has been reached. Please try again tomorrow.','limit');
    if(wordHits(name+' '+parsed.text).block)return fail(400,'Please remove the blocked word before sending your question.','moderation');
    const row={id:'r'+rand(8),actionToken:rand(12),kind:'inquiry',slug,gearBusinessId:meta.gearBusinessId,parentEmail:account.email,firstName:firstName(name),kid:firstName(names.first),business:names.biz||'',service:'Question for the parent',status:'inquiry',fields:{name,contact:email},thread:[{...parsed,author:'customer',at:new Date().toISOString()}],createdAt:new Date().toISOString(),idempotencyKey:dedupe};
    await ensureBookingLink(row,account);
    await (await store()).put('jobact/'+row.actionToken,account.id+':'+row.id);
    const rows=await loadRequests(account.id);rows.push(row);await saveRequests(account.id,rows);
    await writeJson('bookingids/'+account.id+'/'+dedupe,{id:row.id,payloadHash,createdAt:row.createdAt});
    await neighborNotice(account,row,origin,{parent:true,subject:'A neighbor has a question before booking',lead:'A neighbor sent a private question about '+(names.biz||'your business')+'. Review and reply through the private request. No job or calendar appointment has been created.'});
    await neighborNotice(account,row,origin,{subject:'Your question was sent to the parent',lead:'Your question was sent to the parent. Keep this private link to read their reply or ask a follow-up question. No job has been booked.'});
    return body.json===true?json(200,{ok:true,id:row.id,manageUrl:bookingUrl(row,origin)}):{...redirect(bookingUrl(row,origin)),status:303};
  }

  if (method === "POST" && route === "slug") {
    const account = await me();
    if (!account || !account.emailVerifiedAt) return withCors(json(401, { ok: false, error: "auth" }), req.headers && req.headers.origin);
    // Family plan: the caller may name which of the family's pages is
    // moving (body.from); without one, the primary page moves, as before.
    const from = String(body.from || account.slug || "").trim().toLowerCase();
    const next = String(body.slug || "").trim().toLowerCase();
    if (!from || !slugsOf(account).includes(from)) return withCors(json(400, { ok: false, error: "slug", message: "Publish the page first." }), req.headers && req.headers.origin);
    if (next === from) return withCors(json(200, { ok: true, slug: from, url: (origin || "") + "/" + from, same: true }), req.headers && req.headers.origin);
    const slugErr = checkSlug(next);
    if (slugErr) return withCors(json(400, { ok: false, error: "slug", message: slugErr }), req.headers && req.headers.origin);
    const taken = await readJson("pages/" + next + ".json");
    if (taken && (taken.accountId !== account.id || taken.status!=="redirect" || taken.to!==from)) return withCors(json(409, { ok: false, error: "taken", message: "That link is taken. Try another." }), req.headers && req.headers.origin);
    const now = Date.now();
    account.slugChanges = (Array.isArray(account.slugChanges) ? account.slugChanges : []).filter((at) => now - Date.parse(at) < 90 * 864e5);
    if (account.slugChanges.length >= 3) return withCors(json(429, { ok: false, error: "limit", message: "You can change the web address 3 times in 90 days. Try again later." }), req.headers && req.headers.origin);
    const htmlPage = await (await store()).get("pages/" + from + ".html");
    const prev = await readJson("pages/" + from + ".json");
    if (!htmlPage || !prev || prev.accountId !== account.id) return withCors(json(404, { ok: false, error: "missing" }), req.headers && req.headers.origin);
    const until = new Date(now + 90 * 864e5).toISOString();
    await (await store()).put("pages/" + next + ".html", rewritePublishedSlug(htmlPage, from, next));
    await writeJson("pages/" + next + ".json", { ...prev, slug: next, status: prev.status, updatedAt: new Date(now).toISOString() });
    account.formerSlugs = Array.isArray(account.formerSlugs) ? account.formerSlugs : [];
    for (const old of account.formerSlugs) {
      const rec = await readJson("pages/" + old + ".json");
      // Only this page's own redirects follow it to the new address; a
      // sibling page's redirects keep pointing at the sibling.
      if (rec && rec.accountId === account.id && rec.status === "redirect" && rec.to === from) {
        rec.to = next;
        rec.until = until;
        await writeJson("pages/" + old + ".json", rec);
      }
    }
    await writeJson("pages/" + from + ".json", { slug: from, accountId: account.id, status: "redirect", to: next, until, updatedAt: new Date(now).toISOString() });
    const oldViews = await readJson("views/" + from + ".json");
    if (oldViews && !(await readJson("views/" + next + ".json"))) await writeJson("views/" + next + ".json", oldViews);
    await renameGearBusiness(account,from,next);
    if (!account.formerSlugs.includes(from)) account.formerSlugs.push(from);
    retargetCalFeed(account, from, next);
    swapAccountSlug(account, from, next);
    const existingReqs = await loadRequests(account.id);
    let reqMoved = false;
    for (const row of existingReqs) {
      if (row && row.slug === from) { row.slug = next; reqMoved = true; }
    }
    if (reqMoved) await saveRequests(account.id, existingReqs);
    // The build behind the page follows it to the new address.
    if (prev.draftCode) {
      const built = await readJson("drafts/" + prev.draftCode + ".json");
      if (built && built.pageSlug === from) await writeJson("drafts/" + prev.draftCode + ".json", { ...built, pageSlug: next });
      if (account.builds && account.builds[prev.draftCode]) account.builds[prev.draftCode].slug = next;
    }
    account.slugChanges.push(new Date(now).toISOString());
    await saveAccount(account);
    return withCors(json(200, { ok: true, slug: next, from, url: (origin || "") + "/" + next, until }), req.headers && req.headers.origin);
  }

  if (method === "POST" && route === "auth/start") {
    const email = emailOk(body.email);
    if (!email) return withCors(json(400, { ok: false, error: "email" }), req.headers && req.headers.origin);
    const day = new Date().toISOString().slice(0, 10);
    if (await countKey(counterKey("authem", email), 5)) return withCors(json(429, { ok: false, error: "limit" }), req.headers && req.headers.origin);
    if (await countKey(counterKey("authip", clientIp(req)), EMAILS_PER_ADDRESS)) return withCors(json(429, { ok: false, error: "limit" }), req.headers && req.headers.origin);
    let account = await accountByEmail(email);
    const code = String(randomInt(100000, 1000000));
    if (!account) account = { id: rand(8), email, createdAt: new Date().toISOString(), consentAt: null, plan: null, paidUntil: null, slug: null, slugs: [] };
    if(!account.trialEndsAt){const clock=await readJson(trialKey(email));if(clock&&clock.trialEndsAt){account.trialStartedAt=clock.trialStartedAt;account.trialEndsAt=clock.trialEndsAt;}}
    account.verifyHash = sha(code + ":" + email);
    account.verifyExpires = Date.now() + 20 * 60 * 1000;
    account.verifyTries = 0;
    const wantDraft = String(body.draft || "").trim().toLowerCase();
    const validDraft = /^[a-z0-9]{8}$/.test(wantDraft) ? wantDraft : "";
    const linkToken = await issueSignInLink(account, account.verifyExpires, validDraft);
    const signInUrl = (origin || "") + "/api/auth/link/" + linkToken;
    await saveAccount(account);
    const reply = supportReply();
    const unread = reply ? "" : "\n\nReplies to this email aren't read.";
    const mailed = await sendMail({
      to: email,
      replyTo: reply,
      forParent: true,
      origin,
      subject: "Open your kids’ pages — Hustle Builder sign-in",
      expiresAt:account.verifyExpires,
      text: "Open your kids’ pages on this phone or computer:\n" + signInUrl + "\n\nYour code is " + code + ".\n\nThe button and code expire in 20 minutes and work once. Signing in on a new phone keeps your other devices signed in.\n\nBookmark hustlebuilder.org/account to come back anytime — no password needed.\n\nIf you did not ask for this, ignore this email.\n\nPublishing a page shows a child’s first name and a town. A booked job’s name, address, and time are saved until about 30 days after the scheduled job for the family calendar." + unread,
      html: "<div style=\"font:16px/1.55 system-ui,-apple-system,sans-serif;color:#16201C;max-width:480px\">"
        + "<h2 style=\"margin:0 0 12px;font-size:22px;line-height:1.2\">Your Hustle Builder sign-in</h2>"
        + "<p style=\"margin:0 0 16px\"><a href=\"" + mailEscape(signInUrl) + "\" style=\"display:inline-block;background:#CF4335;color:#FFFFFF;padding:14px 24px;border-radius:999px;text-decoration:none;font-weight:700;font-size:17px\">Open my kids’ pages</a></p>"
        + "<p style=\"margin:0 0 8px;color:#4F6358\">Or type this 6-digit code on the other screen:</p>"
        + "<p style=\"margin:0 0 18px\"><b style=\"display:inline-block;padding:10px 16px;border-radius:10px;background:#F4F1EA;border:1px solid #E5E0D6;font-size:24px;letter-spacing:3px;color:#16201C\">" + code + "</b></p>"
        + "<p style=\"margin:0 0 10px;font-size:14.5px;color:#4F6358\"><b>Coming back later?</b> Bookmark <b>hustlebuilder.org/account</b> — no password needed. Signing in on a new phone keeps your other devices signed in.</p>"
        + "<p style=\"margin:0;font-size:14px;color:#6B7280\">The button and code expire in 20 minutes and work once. If you did not ask for this, ignore this email.</p>"
        + (reply ? "" : "<p style=\"margin:12px 0 0;font-size:13.5px;color:#6B7280\">Replies to this email aren't read.</p>")
        + "</div>"
    });
    if (!mailed.ok) return withCors(json(503, { ok: false, error: "mail" }), req.headers && req.headers.origin);
    const out = { ok: true, test: !!mailed.test };
    if (testMode()) { out.devCode = code; out.devLink = signInUrl; }
    return withCors(json(200, out), req.headers && req.headers.origin);
  }

  const signInLink = route.match(/^auth\/link\/([a-f0-9]{48})$/);
  if ((method === "GET" || method === "POST") && signInLink) {
    const hit = await signInLinkRecord(signInLink[1]);
    const account = hit && hit.account;
    const targetDraft = hit && hit.draft;
    if (!account) return shell(404, "This sign-in link is finished", `<h1>This sign-in link is finished</h1><p>Sign-in links work once and expire after 20 minutes.</p><p><a class="hb-btn" href="/?account=1">Get a new code</a></p>`);
    if (method === "GET") {
      // "same-origin" (not the usual no-referrer) so the browser sends this
      // site's Origin with the button's POST; no-referrer makes it "null".
      const page = shell(200, "Sign in", `<h1>Sign in to Hustle Builder</h1><p>As <b>${mailEscape(maskEmail(account.email))}</b>, on this phone or computer.${targetDraft ? " Your saved build will open right after you sign in." : ""}</p><form method="post" action="/api/auth/link/${signInLink[1]}"><button type="submit">Sign in</button></form><p style="font-size:15px;color:#53625A">Not you? Close this page. Nothing changes until the button is tapped.</p>`);
      page.headers = { ...page.headers, "referrer-policy": "same-origin" };
      return page;
    }
    // A sign-in form can only be submitted from this site itself, so another
    // site cannot quietly sign a visitor into someone else's account.
    const from = String((req.headers && (req.headers.origin || req.headers.Origin)) || "");
    const fetchSite = String((req.headers && (req.headers["sec-fetch-site"] || req.headers["Sec-Fetch-Site"])) || "");
    if (from !== await publicOrigin(req.origin) && !((from === "" || from === "null") && fetchSite === "same-origin")) return shell(403, "Sign in", `<h1>Open the link again</h1><p>Open the sign-in link from your email, then tap Sign in.</p>`);
    account.verifyHash = "";
    const signedIn = await completeSignIn(account, origin);
    const dest = targetDraft ? "/?draft=" + targetDraft + "&signedin=1" : "/?account=1&signedin=1";
    return { status: 303, headers: { location: dest, "cache-control": "no-store", "set-cookie": sessionCookieHeader(signedIn.token), "referrer-policy": "no-referrer" }, body: "" };
  }

  if (method === "POST" && route === "auth/verify") {
    if (await countKey(counterKey("authverify", clientIp(req), new Date().toISOString().slice(0, 13)), 240)) return rateLimitedResp(req.headers && req.headers.origin);
    const email = emailOk(body.email);
    const code = String(body.code || "").replace(/\s+/g, "");
    if (!email || !/^\d{6}$/.test(code)) return withCors(json(400, { ok: false, error: "code" }), req.headers && req.headers.origin);
    const account = await accountByEmail(email);
    if (!account || !account.verifyHash || Date.now() > account.verifyExpires) return withCors(json(400, { ok: false, error: "code" }), req.headers && req.headers.origin);
    account.verifyTries = (account.verifyTries || 0) + 1;
    if (account.verifyTries > 8) { account.verifyHash = ""; await dropSignInLink(account); await saveAccount(account); return withCors(json(400, { ok: false, error: "code" }), req.headers && req.headers.origin); }
    if (!safeEqual(account.verifyHash, sha(code + ":" + email))) { await saveAccount(account); return withCors(json(400, { ok: false, error: "code" }), req.headers && req.headers.origin); }
    account.verifyHash = "";
    const { token } = await completeSignIn(account, origin);
    return withCors(json(200, { ok: true, token, email, consent: consentReady(account), slug: account.slug || "", slugs: slugsOf(account), plan: account.plan || "", paid: paid(account) }, { "set-cookie": sessionCookieHeader(token) }), req.headers && req.headers.origin);
  }

  if (method === "POST" && route === "auth/logout") {
    const account = await me();
    if (account) {
      // This device only, unless the parent asks to sign out everywhere
      // (a lost phone, or a device they no longer share).
      await endSessions(account, body.everywhere === true ? null : requestToken(req.headers));
      await saveAccount(account);
    }
    return withCors(json(200, { ok: true }, { "set-cookie": clearSessionCookieHeader() }), req.headers && req.headers.origin);
  }

  if (method === "GET" && route === "me") {
    const account = await me();
    if (!account) {
      const optAuth = String(req.headers?.["x-hb-optional-auth"] || req.headers?.["X-HB-Optional-Auth"] || "") === "1";
      return withCors(json(optAuth ? 200 : 401, { ok: false, error: "auth" }), req.headers && req.headers.origin);
    }
    await ensureCalToken(account);
    const base = origin || "";
    const calendars = await calendarList(account, base);
    const allToken = slugsOf(account).length > 1 ? await ensureParentFeed(account) : "";
    const allFeed = allToken ? { name: "All kids' jobs", ...feedLinks(base, allToken) } : null;
    const asked = String((req.query && req.query.get && req.query.get("slug")) || "").trim().toLowerCase();
    const picked = calendars.find((item) => item.slug === asked) || calendars.find((item) => item.slug === String(account.slug || "").trim().toLowerCase()) || null;
    const used = await trialCount(account.email);
    const builds = await familyBuilds(account);
    if (builds.changed) await saveAccount(account);
    const season = seasonOffer();
    const year = yearOffer();
    return withCors(json(200, {
      ok: true, email: account.email, verified: !!account.emailVerifiedAt, consent: consentReady(account), consentMethod: consentReady(account) ? (account.consentMethod || "") : "",
      plan: account.plan || "", planName: comped(account) ? "Friends & family" : account.planName || "", paidUntil: account.paidUntil || "", paid: paid(account), comp: comped(account),
      grace: inGrace(account), graceDays: graceLeftDays(account), renewable: renewable(account),
      trialUsed: used, trialLeft: null,
      trialDays: trialLengthDays(), trialDaysLeft: trialDaysLeft(account), trialEndsAt: account.trialEndsAt || "",
      trialOver: trialOver(account, used),
      exportAllowed: !onBreak(account) && !trialOver(account, used),
      seasonName: season.name, seasonEnd: season.end, yearEnd: year.end,
      shareStreet: !!account.shareStreet, jobCode: account.jobCode || account.draftCode || "",
      slug: account.slug || "", slugs: slugsOf(account), url: account.slug && base ? base + "/" + account.slug : "", venmo: account.venmo || "", testMode: testMode(),
      payMode: paywallMode(), indexable: !!account.indexable, draftCode: account.draftCode || "",
      playtest: account.playtestCode === PLAYTEST_CODE,
      builds: builds.list,
      ...(picked ? { calUrl: picked.calUrl, calWebcal: picked.calWebcal, calGoogle: picked.calGoogle, calSubscribe: picked.calSubscribe, calName: picked.name, calSlug: picked.slug } : { ...feedLinks(base, account.calToken), calName: "Hustle Jobs", calSlug: "" }),
      ...(allFeed ? { calAllUrl: allFeed.calUrl, calAllWebcal: allFeed.calWebcal, calAllGoogle: allFeed.calGoogle, calAllSubscribe: allFeed.calSubscribe, calAllName: allFeed.name } : {}),
      calendars
    }), req.headers && req.headers.origin);
  }

  if (method === "POST" && route === "funnel") {
    if (!allowBurst("funnel", clientIp(req), 240)) return rateLimitedResp(req.headers && req.headers.origin);
    const event = String(body.event || "");
    if (event !== "ref_visit") return withCors(json(400, { ok: false, error: "event" }), req.headers && req.headers.origin);
    await noteFunnel(event);
    return withCors(json(200, { ok: true }), req.headers && req.headers.origin);
  }

  if (method === "POST" && route === "consent") {
    const account = await me();
    if (!account || !account.emailVerifiedAt) return withCors(json(401, { ok: false, error: "auth" }), req.headers && req.headers.origin);
    if (body.consent !== true) return withCors(json(400, { ok: false, error: "consent" }), req.headers && req.headers.origin);
    if (consentReady(account)) return withCors(json(200, { ok: true, consent: true, already: true, method: account.consentMethod }), req.headers && req.headers.origin);
    account.noticeAcceptedAt = new Date().toISOString();
    account.consentVersion = CONSENT_VERSION;
    if (account.plan && paid(account) && !comped(account)) {
      markPlanConsent(account, account.consentPaymentIntent || "");
      await saveAccount(account);
      return withCors(json(200, { ok: true, consent: true, method: "plan_payment", alreadyPaid: true }), req.headers && req.headers.origin);
    }
    const mode = paywallMode();
    if (mode === "stripe") {
      const started = await beginCardCheck(account, origin);
      if (started.consent) return withCors(json(200, { ok: true, consent: true, method: "card_charge", refunded: true }), req.headers && req.headers.origin);
      if (started.error === "stripe-key") return withCors(json(503, { ok: false, error: "stripe-key" }), req.headers && req.headers.origin);
      if (started.error || !started.url) return withCors(json(502, { ok: false, error: started.error || "stripe" }), req.headers && req.headers.origin);
      await noteFunnel("check_started");
      return withCors(json(200, { ok: true, needsCard: true, url: started.url, mode: "stripe", reused: !!started.reused }), req.headers && req.headers.origin);
    }
    const now = new Date().toISOString();
    const pi = "pi_test_" + account.id;
    await writeJson("payintents/" + pi + ".json", { accountId: account.id, purpose: "parent_verification" });
    account.consentAt = now;
    account.consentMethod = "card_charge";
    account.consentVersion = CONSENT_VERSION;
    account.consentPaymentIntent = pi;
    account.consentRefundedAt = now;
    await applyConsentTrial(account, testMode() ? body.fingerprint : "");
    await saveAccount(account);
    await noteFunnel("check_passed");
    return withCors(json(200, { ok: true, consent: true, refunded: true, mode, method: "card_charge", consentAt: account.consentAt }), req.headers && req.headers.origin);
  }

  if (method === "POST" && route === "consent/confirm") {
    const account = await me();
    if (!account || !account.emailVerifiedAt) return withCors(json(401, { ok: false, error: "auth" }), req.headers && req.headers.origin);
    if (consentReady(account)) return withCors(json(200, { ok: true, consent: true, method: account.consentMethod || "" }), req.headers && req.headers.origin);
    if (paywallMode() !== "stripe" || !account.verifySessionId) return withCors(json(200, { ok: true, consent: false, state: "none" }), req.headers && req.headers.origin);
    const session = await fetchCheckoutSession(account.verifySessionId);
    if (!session) return withCors(json(200, { ok: true, consent: false, state: "error" }), req.headers && req.headers.origin);
    if (session.status === "complete" && session.payment_status === "paid") {
      const refused = await completeVerification(account, session);
      return withCors(json(200, { ok: !refused, consent: consentReady(account), state: refused ? "pending" : "paid", method: account.consentMethod || "", error: refused || "" }), req.headers && req.headers.origin);
    }
    if (session.status === "open") return withCors(json(200, { ok: true, consent: false, state: "open" }), req.headers && req.headers.origin);
    return withCors(json(200, { ok: true, consent: false, state: session.status || "none" }), req.headers && req.headers.origin);
  }

  if (method === "POST" && route === "checkout") {
    const account = await me();
    if (!account || !account.emailVerifiedAt) return withCors(json(401, { ok: false, error: "auth" }), req.headers && req.headers.origin);
    const plan = Object.hasOwn(PLANS,body.plan)?PLANS[body.plan]:null;
    if (!plan) return withCors(json(400, { ok: false, error: "plan" }), req.headers && req.headers.origin);
    const mode = paywallMode();
    if (!renewable(account)) {
      return withCors(json(200, { ok: true, alreadyPaid: true, mode, plan: account.plan || plan.id, paidUntil: account.paidUntil }), req.headers && req.headers.origin);
    }
    if (mode === "test" || mode === "off") {
      const change = grantPlan(account, plan.id);
      markPlanConsent(account, "");
      if (mode === "off") account.paidUntil = new Date(Date.now() + 3650 * 864e5).toISOString();
      const receiptId = "pay-" + account.id + "-" + rand(4);
      const pageSlug = await checkoutSlug(account, body.slug);
      await addReceipt(account, origin, {
        id: receiptId,
        plan: plan.id,
        planName: account.planName,
        amountLabel: plan.label,
        end: account.paidUntil,
        extra: { ...change, ...(pageSlug ? { slug: pageSlug } : {}) }
      });
      await sendReceiptNote(account, origin, receiptId);
      await saveAccount(account);
      await trackPlan(account);
      await releaseHeld(account, origin);
      await noteFunnel("plan_paid");
      return withCors(json(200, { ok: true, mode, plan: plan.id, planName: account.planName, paidUntil: account.paidUntil }), req.headers && req.headers.origin);
    }
    if (mode === "stripe") {
      if(!process.env.STRIPE_SECRET_KEY)return json(503,{ok:false,error:'stripe-key'});
      const providerHeaders={Authorization:'Bearer '+process.env.STRIPE_SECRET_KEY};
      if(account.checkoutSessionId){
        const open=await checkOpenCheckout(account,origin),session=open.session||{};
        if(open.state==='error')return json(502,{ok:false,error:'stripe'});
        if(open.state==='paid')return json(200,{ok:true,alreadyPaid:true,mode,plan:account.plan||plan.id,paidUntil:account.paidUntil});
        if(open.state==='pending')return json(200,{ok:true,pending:true,mode:'stripe'});
        if(open.state==='open'){
          if(account.checkoutPlan===plan.id)return json(200,{ok:true,mode:'stripe',url:session.url,reused:true});
          // The parent went back and picked the other plan. Close the open
          // session first so the old price can never be paid by mistake; if
          // it cannot be closed (it was paid a moment ago), stop here.
          try{const r=await stripeFetch('https://api.stripe.com/v1/checkout/sessions/'+encodeURIComponent(account.checkoutSessionId)+'/expire',{method:'POST',headers:providerHeaders,signal:AbortSignal.timeout(8000)});if(!r.ok)return json(200,{ok:true,pending:true,mode:'stripe'});}catch(e){if(isStripeDefer(e))throw e;return json(502,{ok:false,error:'stripe'});}
        }
        account.checkoutGeneration=(account.checkoutGeneration||0)+1;
        account.checkoutSessionId='';account.checkoutUrl='';account.checkoutPlan='';
      }
      // A try that never produced a session (the provider call failed) keeps
      // its plan so a retry is idempotent. Asking for the other plan is a new
      // attempt with its own idempotency key.
      if(account.checkoutPlan&&account.checkoutPlan!==plan.id)account.checkoutGeneration=(account.checkoutGeneration||0)+1;
      const checkoutPlan=plan;
      account.checkoutPlan=checkoutPlan.id;
      const pageSlug=await checkoutSlug(account, body.slug);
      const attempt=sha('checkout:'+account.id+':'+(account.checkoutGeneration||0));
      const params=new URLSearchParams();
      params.set('mode','payment');params.set('customer_email',account.email);
      params.set('success_url',origin+'/?hosting=paid');params.set('cancel_url',origin+'/?hosting=cancel');
      params.set('line_items[0][quantity]','1');params.set('line_items[0][price_data][currency]','usd');
      params.set('line_items[0][price_data][unit_amount]',String(checkoutPlan.amount));
      params.set('line_items[0][price_data][product_data][name]','Hustle Builder hosting, '+planOffer(checkoutPlan.id,planBase(account)).name+', through '+niceDate(planOffer(checkoutPlan.id,planBase(account)).end));
      params.set('metadata[accountId]',account.id);params.set('metadata[plan]',checkoutPlan.id);params.set('metadata[attempt]',attempt);
      if(pageSlug){params.set('metadata[slug]',pageSlug);params.set('payment_intent_data[metadata][slug]',pageSlug);}
      params.set('payment_intent_data[statement_descriptor_suffix]',STATEMENT_SUFFIX);
      let response,data;
      try{response=await stripeFetch('https://api.stripe.com/v1/checkout/sessions',{method:'POST',headers:{...providerHeaders,'Content-Type':'application/x-www-form-urlencoded','Idempotency-Key':'hb-checkout-'+attempt},body:params,signal:AbortSignal.timeout(8000)});data=await response.json();}catch(e){if(isStripeDefer(e))throw e;await saveAccount(account);return json(502,{ok:false,error:'stripe'});}
      if(!response.ok||!data.url||!data.id){await saveAccount(account);return json(502,{ok:false,error:'stripe'});}
      account.checkoutSessionId=data.id;account.checkoutUrl=data.url;account.checkoutPendingAt=new Date().toISOString();
      await saveAccount(account);
      await noteFunnel("checkout_started");
      return json(200,{ok:true,mode:'stripe',url:data.url});
    }
    return withCors(json(400, { ok: false, error: "paywall" }), req.headers && req.headers.origin);
  }

  // The parent's browser lands back here after Stripe. Do not wait on the
  // webhook alone: look the session up and apply it now if it was paid.
  if (method === "POST" && route === "checkout/confirm") {
    const account = await me();
    if (!account || !account.emailVerifiedAt) return withCors(json(401, { ok: false, error: "auth" }), req.headers && req.headers.origin);
    let state = "none";
    if (paywallMode() === "stripe" && account.checkoutSessionId) state = (await checkOpenCheckout(account, origin)).state;
    return withCors(json(200, { ok: true, state, paid: paid(account), paidUntil: account.paidUntil || "", planName: account.planName || "" }), req.headers && req.headers.origin);
  }

  if (method === "POST" && route === "stripe/webhook") {
    const secret = process.env.STRIPE_WEBHOOK_SECRET || "";
    const header = (req.headers && (req.headers["stripe-signature"] || req.headers["Stripe-Signature"])) || "";
    if (!stripeSignatureOk(req.body || "", header, secret)) return withCors(json(400, { ok: false, error: "signature" }), req.headers && req.headers.origin);
    let event;
    try { event = JSON.parse(req.body || "{}"); } catch { return withCors(json(400, { ok: false, error: "json" }), req.headers && req.headers.origin); }
    const legacyEvent=String(event.id||'');
    if(/^[A-Za-z0-9_-]{1,80}$/.test(legacyEvent)&&await (await store()).get('stripe-events/'+legacyEvent))return json(200,{ok:true,duplicate:true});
    if (event.type === 'charge.refunded' || event.type === 'charge.dispute.created') {
      const obj = event.data?.object || {}, pi = String(obj.payment_intent || '');
      if (!/^evt_[A-Za-z0-9_]+$/.test(event.id || '') || !/^pi_[A-Za-z0-9_]+$/.test(pi)) return json(200, { ok: true, ignored: true });
      // A partial refund is a goodwill gesture, not the plan being undone.
      if (event.type === 'charge.refunded' && !(obj.refunded === true || (Number(obj.amount) > 0 && Number(obj.amount_refunded) >= Number(obj.amount)))) return json(200, { ok: true, ignored: true, partial: true });
      // The refunded 50¢ parent check is not a plan. It must not end a plan or take a page down.
      if (obj.metadata && obj.metadata.purpose === 'parent_verification') return json(200, { ok: true, ignored: true, verification: true });
      let pointer = await readJson('payintents/' + pi + '.json');
      if (!pointer) {
        // A payment from before receipts recorded their Stripe payment: ask
        // Stripe which checkout it belonged to, remember the answer, and
        // have Stripe deliver the event again so it runs under that
        // account's lock.
        const found = await paymentFromStripe(pi);
        if (!found) return json(200, { ok: true, ignored: true });
        if (found.purpose === 'parent_verification') {
          await writeJson('payintents/' + pi + '.json', found);
          return json(200, { ok: true, ignored: true, verification: true });
        }
        await writeJson('payintents/' + pi + '.json', found);
        return json(503, { ok: false, error: 'retry' }, { 'retry-after': '60' });
      }
      if (pointer.purpose === 'parent_verification') return json(200, { ok: true, ignored: true, verification: true });
      const account = /^[a-f0-9]{8,32}$/.test(String(pointer.accountId || '')) ? await readJson('accounts/' + pointer.accountId + '.json') : null;
      if (!account) return json(200, { ok: true, ignored: true });
      const changed = await revokeReceipt(account, pointer.receiptId, event.type === 'charge.refunded' ? 'refund' : 'dispute', origin);
      return json(200, { ok: true, refunded: changed });
    }
    if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') {
      const session=event.data?.object||{},meta=session.metadata||{},plan=Object.hasOwn(PLANS,meta.plan)?PLANS[meta.plan]:null;
      if(!/^evt_[A-Za-z0-9_]+$/.test(event.id||'')||!/^cs_[A-Za-z0-9_]+$/.test(session.id||''))return json(400,{ok:false,error:'event'});
      if(session.payment_status!=='paid')return json(200,{ok:true,ignored:true});
      if(meta.purpose==='parent_verification'){
        if(Number(session.amount_total)!==VERIFY_CENTS||session.currency!=='usd'||!/^([a-f0-9]{16})$/.test(meta.accountId||''))return json(400,{ok:false,error:'payment'});
        const account=await readJson('accounts/'+meta.accountId+'.json');
        if(!account)return json(200,{ok:true,ignored:true});
        const refused=await completeVerification(account,session);
        if(refused==="refund")return json(503,{ok:false,error:refused},{'retry-after':'60'});
        if(refused)return json(400,{ok:false,error:refused});
        return json(200,{ok:true,verification:true});
      }
      if(!plan||session.amount_total!==plan.amount||session.currency!=='usd'||!/^([a-f0-9]{16})$/.test(meta.accountId||''))return json(400,{ok:false,error:'payment'});
      if(await readJson('payments/'+sha(session.id)+'.json'))return json(200,{ok:true,duplicate:true});
      const account=await readJson('accounts/'+meta.accountId+'.json');
      if(account){
        const refused=await fulfillPaidSession(account,session,origin,event.id);
        if(refused)return json(400,{ok:false,error:refused});
      }
      else await writeJson('payments/'+sha(session.id)+'.json',{eventId:event.id,sessionId:session.id,processedAt:new Date().toISOString()});
    }
    return withCors(json(200,{ok:true}),req.headers?.origin);
  }

  if (method === "POST" && route === "preview") {
    // The builder labels each open tab at random. One tab is held to 60 a minute
    // so it cannot use up the room's share. Callers without a label share 180.
    const tab = String((req.headers && req.headers["x-hb-tab"]) || "");
    const labelled = /^[0-9a-f]{16}$/.test(tab);
    if (!(labelled ? allowBurst("previewtab", tab, 120) : allowBurst("previewbare", clientIp(req), 180)) || !allowBurst("preview", clientIp(req), 1200)) return rateLimitedResp(req.headers && req.headers.origin, "Preview is refreshing too fast. Pause for a moment.");
    if (!body || !body.cfg || typeof body.cfg !== "object" || Array.isArray(body.cfg)) {
      return withCors(json(400, { ok: false, error: "cfg" }), req.headers && req.headers.origin);
    }
    const safeCfg = sanitizeSiteCfg(body.cfg, { forcedPublish: null });
    const rendered = renderSiteHtml(safeCfg);
    return withCors({ status: 200, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }, body: JSON.stringify({ ok: true, html: rendered }) }, req.headers && req.headers.origin);
  }

  if (method === "POST" && route === "render-site") {
    let account = await me();
    let kidSes = null;
    if (!account) {
      kidSes = await kidEditSessionFromRequest(req);
      if (kidSes) account = kidSes.account;
    }
    if (!account) return withCors(json(401, { ok: false, error: "auth", message: "Sign in with the parent account to download or open a full backup copy." }), req.headers && req.headers.origin);
    if (onBreak(account) || trialOver(account, 0)) {
      return withCors(json(402, { ok: false, error: "break", message: "Pick a plan in your parent account to download this website." }), req.headers && req.headers.origin);
    }
    if (await countKey(counterKey("rendersite", account.id, new Date().toISOString().slice(0, 13)), 40)) {
      return rateLimitedResp(req.headers && req.headers.origin, "Too many backup exports this hour. Wait a little while and try again.");
    }
    if (!body || !body.cfg || typeof body.cfg !== "object" || Array.isArray(body.cfg)) {
      return withCors(json(400, { ok: false, error: "cfg" }), req.headers && req.headers.origin);
    }
    const safeCfg = sanitizeSiteCfg(body.cfg, { forcedPublish: null });
    if (kidSes) {
      safeCfg.email = "";
      safeCfg.phone = kidSes.meta.phone ? String(kidSes.meta.phone) : "";
      safeCfg.phoneDigits = kidSes.meta.showPhone ? safeCfg.phone.replace(/[^\d+]/g, "") : "";
      safeCfg.showPhone = !!kidSes.meta.showPhone;
      safeCfg.venmo = account.venmo || "";
      safeCfg.phone2Digits = "";
      safeCfg.email2 = "";
    }
    const rendered = renderSiteHtml(safeCfg);
    return withCors({ status: 200, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }, body: JSON.stringify({ ok: true, html: rendered }) }, req.headers && req.headers.origin);
  }

  if (method === "POST" && route === "publish") {
    const account = await me();
    if (!account || !account.emailVerifiedAt) return withCors(json(401, { ok: false, error: "auth" }), req.headers && req.headers.origin);
    if (!consentReady(account)) return withCors(json(403, { ok: false, error: "consent" }), req.headers && req.headers.origin);
    if (onBreak(account) || trialOver(account, 0)) return withCors(json(402, { ok: false, error: "break", message: "This plan is taking a break. Renew it, then publish again." }), req.headers && req.headers.origin);
    const slug = String(body.slug || account.slug || "").trim().toLowerCase();
    const slugErr = checkSlug(slug);
    if (slugErr) return withCors(json(400, { ok: false, error: "slug", message: slugErr }), req.headers && req.headers.origin);
    const indexableEarly = body.indexable === true;
    const baseOrigin = siteOrigin(origin);
    const hasCfg = body.cfg && typeof body.cfg === "object" && !Array.isArray(body.cfg);
    if (!hasCfg && !testMode()) {
      return withCors(json(400, { ok: false, error: "cfg-required", message: "Please reload Hustle Builder and try publishing again." }), req.headers && req.headers.origin);
    }
    const htmlIn = hasCfg
      ? renderSiteHtml(sanitizeSiteCfg(body.cfg, { forcedPublish: { slug, book: baseOrigin + "/api/book", indexable: indexableEarly, url: baseOrigin + "/" + slug, image: baseOrigin + "/api/card/" + slug + ".png" } }))
      : String(body.html || "");
    const shape = pageOk(htmlIn);
    if (shape) return withCors(json(400, { ok: false, error: "page", message: shape }), req.headers && req.headers.origin);
    const words = checkPage(htmlIn);
    if (words) return withCors(json(400, { ok: false, error: "moderation", message: words }), req.headers && req.headers.origin);
    const steep = pricesOverMax(htmlIn);
    if (steep.length) return withCors(json(400, { ok: false, error: "price", message: "A job price is over $999 (" + steep[0] + "). Lower it, then publish again. The live page was not changed." }), req.headers && req.headers.origin);
    const existing = await readJson("pages/" + slug + ".json");
    if (existing && existing.accountId !== account.id) return withCors(json(409, { ok: false, error: "taken" }), req.headers && req.headers.origin);
    if (existing && existing.status === "down") return withCors(json(403, { ok: false, error: "down" }), req.headers && req.headers.origin);
    // Family plan: a slug this account does not own yet — and, per the
    // check above, no other family owns — JOINS the account instead of
    // refusing. It rides the account's one trial/payment: the trial-start
    // block below only fires when trialStartedAt is unset, so an added
    // page never restarts or extends the trial and never opens a checkout.
    const ownedBefore = slugsOf(account);
    const addedPage = !ownedBefore.includes(slug);
    if (addedPage && ownedBefore.length >= MAX_PAGES_PER_ACCOUNT) return withCors(json(400, { ok: false, error: "pages", message: "This account already has " + MAX_PAGES_PER_ACCOUNT + " pages, which is the most one family plan covers." }), req.headers && req.headers.origin);
    const titleMatch = htmlIn.match(/<title>([^<]*)<\/title>/i);
    const cardTitle = clipField(body.cardTitle || (titleMatch && titleMatch[1]) || slug, 60);
    const cardLine = clipField(body.cardLine || "Book a day", 80);
    const accent = /^#[0-9a-fA-F]{6}$/.test(String(body.accent || "")) ? String(body.accent) : "#CF4335";
    const petIds = new Set(["dog", "cat", "fish", "bird", "small"]);
    const pets = Array.isArray(body.pets) ? [...new Set(body.pets.map((v) => String(v)))].filter((v) => petIds.has(v)).slice(0, 5) : [];
    const indexable = body.indexable === true;
    const pageUrl = (origin || "") + "/" + slug;
    const theme = body.theme === "neighbor" ? "neighbor" : body.theme === "hustle" ? "hustle" : "";
    const image = pets.length && !theme ? petOgImage(origin, pets) : (origin || "") + "/api/card/" + slug + ".png";
    let stored = decoratePage(htmlIn, { title: cardTitle, description: cardLine, image, url: pageUrl, indexable });
    if (body.showPhone !== true) stored = hidePhone(stored, body.phone || "");
    stored = stripParentContact(stored);
    await (await store()).put("pages/" + slug + ".html", stored);
    const pageNames = namesFromHtml(stored);
    const keptStatus = existing && ["paused","review"].includes(existing.status) ? existing.status : "live";
    await writeJson("pages/" + slug + ".json", {
      ...existing, slug, accountId: account.id, status: keptStatus, updatedAt: new Date().toISOString(), bytes: stored.length,
      indexable, card: { title: cardTitle, line: cardLine, accent, pets, theme },
      names: { first: pageNames.first, biz: pageNames.biz }, legacyInbox: pageNames.legacyInbox
    });
    addAccountSlug(account, slug);
    await syncGearBusiness(account,{slug,draftCode:body.draftCode});
    // Which kid's build this page came from, so the parent can open that
    // build (website, flyers, jobs) from the account on any device.
    {
      const from = String(body.draftCode || "").trim().toLowerCase();
      const fromRec = /^[a-z0-9]{8}$/.test(from) ? await readJson("drafts/" + from + ".json") : null;
      if (fromRec && draftOwnedBy(fromRec, account, from) && await draftFresh(from, fromRec)) {
        noteBuild(account, from, fromRec.draft, { at: fromRec.updatedAt || new Date().toISOString(), slug });
        const pageKey = "pages/" + slug + ".json";
        const pageRec = await readJson(pageKey);
        if (pageRec) await writeJson(pageKey, { ...pageRec, draftCode: from });
        if (fromRec.pageSlug !== slug) await writeJson("drafts/" + from + ".json", { ...fromRec, pageSlug: slug });
      }
    }
    account.indexable = indexable;
    // The publishing parent's browser names the family's time zone, so the
    // calendar shows a 4:00 PM job at 4:00 PM wherever they live.
    const tz = validTz(body.tz);
    if (tz) account.tz = tz;
    if (Object.prototype.hasOwnProperty.call(body, "venmo")) account.venmo = cleanVenmo(body.venmo);
    // A checkout, including one that is abandoned or never paid, does not
    // start this clock. Consent does, and so does the first publish when
    // consent did not. A clock already on the account (same Gmail inbox,
    // or a card that already had a trial) is left as it is.
    if (!paid(account)) beginTrial(account);
    await rememberAccount(account);
    const storeInst = await store();
    const candidateCode = String(body.draftCode || "").trim().toLowerCase();
    let jobCode = "";
    if (/^[a-z0-9]{8}$/.test(candidateCode)) {
      const draftRec = await readJson("drafts/" + candidateCode + ".json");
      const existingOwner = String((await storeInst.get("jobcode/" + candidateCode)) || "").trim();
      if ((!draftRec || draftOwnedBy(draftRec, account, candidateCode)) && (!existingOwner || existingOwner === account.id)) {
        jobCode = candidateCode;
      }
    }
    if (!jobCode) {
      for (const fallback of [account.jobCode, account.draftCode]) {
        const cleanCode = String(fallback || "").trim().toLowerCase();
        if (!/^[a-z0-9]{8}$/.test(cleanCode)) continue;
        const existingOwner = String((await storeInst.get("jobcode/" + cleanCode)) || "").trim();
        if (!existingOwner || existingOwner === account.id) { jobCode = cleanCode; break; }
      }
    }
    while (!jobCode) {
      const nextCode = rand(4).slice(0, 8);
      const existingOwner = String((await storeInst.get("jobcode/" + nextCode)) || "").trim();
      if (!existingOwner || existingOwner === account.id) jobCode = nextCode;
    }
    account.jobCode = jobCode;
    await storeInst.put("jobcode/" + account.jobCode, account.id);
    // "renamed" is when the page at the primary address is not the one the
    // last live note announced — the address moved and this publish is the
    // first at the new one. (sendLiveNote's mailed set suppresses the note
    // entirely for pages already announced, so this only picks wording.)
    const liveKind = addedPage && ownedBefore.length > 0
      ? "added"
      : account.slug === slug && account.liveMailed && account.liveMailed !== slug ? "renamed" : "";
    await sendLiveNote(account, origin, slug, liveKind, body.draftCode);
    if (!existing) await noteFunnel("published");
    await saveAccount(account);
    const url = (origin || "") + "/" + slug;
    const used = await trialCount(account.email);
    return withCors(json(200, { ok: true, slug, url, updated: !!existing, added: addedPage, slugs: slugsOf(account), jobCode: account.jobCode, trialLeft: null, trialDaysLeft: trialDaysLeft(account), trialEndsAt: account.trialEndsAt || "" }), req.headers && req.headers.origin);
  }

  if (method === "POST" && route === "unpublish") {
    const account = await me();
    if (!account) return withCors(json(401, { ok: false, error: "auth" }), req.headers && req.headers.origin);
    // Family plan: unpublishing is per page — the caller names the page,
    // defaulting to the primary, and sibling pages stay up.
    const slug = String(body.slug || account.slug || "").trim().toLowerCase();
    if (!slug || !slugsOf(account).includes(slug)) return withCors(json(200, { ok: true }), req.headers && req.headers.origin);
    const meta = await readJson("pages/" + slug + ".json");
    if (meta && meta.accountId === account.id) {
      meta.status = "offline";
      await writeJson("pages/" + slug + ".json", meta);
      await (await store()).del("pages/" + slug + ".html");
    }
    return withCors(json(200, { ok: true, slug }), req.headers && req.headers.origin);
  }

  if (method === "POST" && route === "account/delete-page") {
    const account = await me();
    if (!account) return withCors(json(401, { ok: false, error: "auth" }), req.headers && req.headers.origin);
    const slug = String(body.slug || "").trim().toLowerCase();
    if (!slug || !slugsOf(account).includes(slug)) return withCors(json(404, { ok: false, error: "missing" }), req.headers && req.headers.origin);
    const meta = await readJson("pages/" + slug + ".json");
    if (meta && meta.accountId === account.id && meta.status && meta.status !== "offline") {
      return withCors(json(409, { ok: false, error: "live", message: "Take the page offline first before deleting it." }), req.headers && req.headers.origin);
    }
    const s = await store();
    if (!meta || meta.accountId === account.id) {
      if (meta && meta.kidEdit && meta.kidEdit.hash) await s.del("kidedit/" + meta.kidEdit.hash + ".json");
      await s.del("pages/" + slug + ".html");
      await s.del("pages/" + slug + ".json");
    }
    const remaining = slugsOf(account).filter((x) => x !== slug);
    account.slugs = remaining;
    account.slug = remaining[0] || "";
    if (account.builds && typeof account.builds === "object") {
      for (const b of Object.values(account.builds)) {
        if (b && b.slug === slug) delete b.slug;
      }
    }
    await saveAccount(account);
    return withCors(json(200, { ok: true, slug, slugs: remaining }), req.headers && req.headers.origin);
  }

  if (method === "DELETE" && route === "account") {
    const account = await me();
    if (!account) return withCors(json(401, { ok: false, error: "auth" }), req.headers && req.headers.origin);
    await releasePlaytest(account);
    await eraseRelated(account);
    for (const slug of slugsOf(account)) {
      await (await store()).del("pages/" + slug + ".html");
      await (await store()).del("pages/" + slug + ".json");
    }
    await endSessions(account, null);
    await dropSignInLink(account);
    if (account.calToken) await (await store()).del("caltokens/" + sha(account.calToken));
    if (account.calAllToken && String(account.calAllToken).toLowerCase() !== String(account.calToken || "").toLowerCase()) {
      await (await store()).del("caltokens/" + sha(account.calAllToken));
    }
    for (const token of Object.values(calFeedsOf(account))) {
      if (token && token !== String(account.calToken || "").toLowerCase()) await (await store()).del("caltokens/" + sha(token));
    }
    await (await store()).del("caljobs/" + account.id + ".json");
    if (account.draftCode) await (await store()).del("drafts/" + account.draftCode + ".json");
    if (account.draftCode) await (await store()).del("draftby/" + account.id + "/" + account.draftCode);
    await (await store()).del("draftacct/" + account.id);
    await (await store()).del("email/" + sha(account.email));
    await (await store()).del("outbox/" + sha(account.email) + ".json");
    await (await store()).del("accounts/" + account.id + ".json");
    return withCors(json(200, { ok: true }, { "set-cookie": clearSessionCookieHeader() }), req.headers && req.headers.origin);
  }

  if (method === "POST" && route === "ask") {
    const email = emailOk(body.email);
    if (!email) return withCors(json(400, { ok: false, error: "email" }), req.headers && req.headers.origin);
    const names = askNames(body);
    const day = new Date().toISOString().slice(0, 10);
    if (await countKey(counterKey("askem", email), 5)) return withCors(json(429, { ok: false, error: "limit" }), req.headers && req.headers.origin);
    if (await countKey(counterKey("askip", clientIp(req)), EMAILS_PER_ADDRESS)) return withCors(json(429, { ok: false, error: "limit" }), req.headers && req.headers.origin);
    const token = rand(24);
    const expires = new Date(Date.now() + ASK_MS).toISOString();
    await writeJson("asks/" + token + ".json", { email, first: names.first, biz: names.biz, createdAt: new Date().toISOString(), expires, status: "waiting", url: "" });
    await ownerIndexSince();
    await (await store()).put("askby/" + sha(email) + "/" + token, String(Date.now()));
    const link = (origin || "") + "/?ask=" + token;
    const who = names.first || "Your kid";
    const ready = names.biz ? who + " is ready to publish " + names.biz + "." : "Your kid is ready to publish a Hustle Builder page.";
    const mailed = await sendMail({
      to: email,
      replyTo: supportReply(),
      forParent: true,
      origin,
      subject: names.biz ? who + " asked you to publish " + names.biz : "Your kid asked you to publish their page",
      text: ready + "\n\n" + trialBlurb() + " A first-time parent verifies their email and makes a $0.50 card payment. We request a full refund through Stripe right away, back to the same card. Your bank may take time to show the credit, or the original charge may disappear. This helps us confirm that an adult is approving and managing the child’s page. Plans never renew automatically.\n\nAfter that, a season is " + PLANS.season.label + " and a year is " + PLANS.year.label + ".\n\nYou would own the account and run the page with your kid. The page itself stays on their phone until you agree. Review the page together on the device where your child built it. Choose Go live, then “I’m the parent — continue here.” This invitation link expires in 7 days, and we delete the request then if you have not agreed. If you ignore this email, we do not collect anything else from the page.\n\nPrivacy notice: " + (origin || "https://hustlebuilder.org") + "/privacy\nQuestions: " + SUPPORT_EMAIL + "\n\n" + link + "\n" + (supportReply() ? "" : "\nReplies to this email aren't read.\n"),
      html: "<div style=\"font:18px/1.45 system-ui,sans-serif\"><p>" + mailEscape(ready) + "</p><p>" + mailEscape(trialBlurb()) + " A first-time parent verifies their email and makes a $0.50 card payment. We request a full refund through Stripe right away, back to the same card. Your bank may take time to show the credit, or the original charge may disappear. This helps us confirm that an adult is approving and managing the child’s page. Plans never renew automatically.</p><p>After that, a season is " + PLANS.season.label + " and a year is " + PLANS.year.label + ".</p><p>The page itself stays on their device until you agree. Review it together there: choose Go live, then “I’m the parent — continue here.”</p><p><a href=\"" + mailEscape(link) + "\">View the invitation</a></p><p>The link expires in 7 days, and we delete this request then if you have not agreed. If you ignore this email, we do not collect anything else from the page.</p><p><a href=\"" + mailEscape((origin || "https://hustlebuilder.org") + "/privacy") + "\">Privacy notice</a></p><p>Questions: <a href=\"mailto:" + SUPPORT_EMAIL + "\">" + SUPPORT_EMAIL + "</a></p>" + (supportReply() ? "" : "<p>Replies to this email aren't read.</p>") + "</div>"
    });
    if (!mailed.ok) return withCors(json(503, { ok: false, error: "mail" }), req.headers && req.headers.origin);
    await noteFunnel("parent_invited");
    return withCors(json(200, { ok: true, token, link, expires }), req.headers && req.headers.origin);
  }

  const askOpen = route.match(/^ask\/([a-f0-9]{32,128})\/open$/i);
  if (method === "POST" && askOpen) {
    const rec = await readAsk(askOpen[1]);
    if (!rec) return withCors(json(404, { ok: false, error: "missing" }), req.headers && req.headers.origin);
    const account=await me();
    const names={first:rec.first||"",biz:rec.biz||""};
    if(!account || account.email!==rec.email)return withCors(json(200,{ok:true,requiresVerification:true,email:rec.email,...names}),req.headers?.origin);
    return withCors(json(200,{ok:true,email:rec.email,...names,consent:consentReady(account),paid:paid(account),slug:account.slug||'',slugs:slugsOf(account),status:rec.status||'waiting',url:rec.url||''}),req.headers?.origin);
  }

  const askDone = route.match(/^ask\/([a-f0-9]{32,128})\/done$/i);
  if (method === "POST" && askDone) {
    let rec = await readAsk(askDone[1]);
    const account=await me();
    // A page sent from the kid's device to the parent's phone never touched this
    // server, so there is no invitation to find. The parent who published it
    // leaves one line for the kid's device: this page is online.
    const sent=!rec&&body.sent===true&&!!account&&/^[a-f0-9]{32}$/.test(askDone[1]);
    if (!rec && !sent) return withCors(json(404, { ok: false, error: "missing" }), req.headers && req.headers.origin);
    if(sent){
      if(await countKey(counterKey("asksent",account.id),40))return withCors(json(429,{ok:false,error:"limit"}),req.headers&&req.headers.origin);
      rec={email:account.email,first:"",biz:"",createdAt:new Date().toISOString(),expires:new Date(Date.now()+ASK_MS).toISOString(),status:"waiting",url:""};
    }
    const slug=String(body.slug||String(body.url||'').split('/').pop()||account?.slug||'').trim().toLowerCase();
    if(!account||account.email!==rec.email||!slugsOf(account).includes(slug))return json(401,{ok:false,error:'auth'});
    const live=await readJson('pages/'+slug+'.json');
    if(!live||live.status!=='live'||live.accountId!==account.id)return json(409,{ok:false,error:'page'});
    rec.status = "live";
    rec.url=origin+"/"+slug;
    rec.liveAt = new Date().toISOString();
    await writeJson("asks/" + askDone[1] + ".json", rec);
    if(sent)await (await store()).put("askby/" + sha(rec.email) + "/" + askDone[1], String(Date.now()));
    return withCors(json(200, { ok: true, status: "live", url: rec.url }), req.headers && req.headers.origin);
  }

  if (method === "POST" && route === "draft") {
    const account = await me();
    if (!account || !consentReady(account)) return withCors(json(403, { ok: false, error: "consent" }), req.headers && req.headers.origin);
    const packed = clipDraft(body.draft);
    if (!packed) return withCors(json(400, { ok: false, error: "draft" }), req.headers && req.headers.origin);
    if (packed.error) return withCors(json(413, { ok: false, error: "big" }), req.headers && req.headers.origin);
    let code = String(body.code || "").trim().toLowerCase();
    if (code && !/^[a-z0-9]{8}$/.test(code)) return withCors(json(400, { ok: false, error: "code" }), req.headers && req.headers.origin);
    const day = new Date().toISOString().slice(0, 10);
    const existing = code ? await readJson("drafts/" + code + ".json") : null;
    // Never overwrite or reassign a draft this parent does not own. Their
    // save still succeeds, under a new code, and the other family's row stays.
    const ownsExisting = !!(existing && draftOwnedBy(existing, account, code));
    const freshDraft = !existing || !ownsExisting;
    if (freshDraft && (await countKey(counterKey("draftacct", account.id), 40) || await countKey(counterKey("draftnew", clientIp(req)), 240))) return withCors(json(429, { ok: false, error: "limit" }), req.headers && req.headers.origin);
    // Two devices editing one kid's build (the kid's tablet and a parent's
    // phone): a save based on an older copy would silently erase the other
    // device's changes. A client that says which version it started from
    // (base) is told when someone else saved since, and gets that version.
    const base = Date.parse(String(body.base || ""));
    if (ownsExisting && Number.isFinite(base) && body.force !== true && Date.parse(existing.updatedAt || 0) > base) {
      return withCors(json(409, { ok: false, error: "stale", code, updatedAt: existing.updatedAt, draft: existing.draft }), req.headers && req.headers.origin);
    }
    let rec = ownsExisting ? existing : null;
    if (freshDraft) {
      code = draftCode();
      rec = { createdAt: new Date().toISOString() };
    }
    rec.draft = packed.draft;
    rec.updatedAt = new Date().toISOString();
    rec.accountId = account.id;
    account.draftCode = code;
    noteBuild(account, code, packed.draft, { at: rec.updatedAt });
    await saveAccount(account);
    await ownerIndexSince();
    await (await store()).put("draftby/" + account.id + "/" + code, String(Date.now()));
    await (await store()).put("draftacct/" + account.id, code);
    await writeJson("drafts/" + code + ".json", rec);
    if (freshDraft) await noteFunnel("draft_started");
    const link = (origin || "") + "/?draft=" + code;
    return withCors(json(200, { ok: true, code, link, updatedAt: rec.updatedAt }), req.headers && req.headers.origin);
  }

  if (method === "POST" && route === "draft/rename") {
    const account = await me();
    if (!account) return withCors(json(401, { ok: false, error: "auth" }), req.headers && req.headers.origin);
    const code = String(body.code || "").trim().toLowerCase();
    if (!/^[a-z0-9]{8}$/.test(code)) return withCors(json(400, { ok: false, error: "code" }), req.headers && req.headers.origin);
    const rec = await readJson("drafts/" + code + ".json");
    if (!rec || !draftOwnedBy(rec, account, code)) return withCors(json(404, { ok: false, error: "missing" }), req.headers && req.headers.origin);
    const bizName = clipField(body.bizName, 80);
    const hasFirst = body.first !== undefined;
    const first = hasFirst ? clipField(body.first, 40) : undefined;
    if (!bizName && !first) return withCors(json(400, { ok: false, error: "name", message: "Enter a name for this draft." }), req.headers && req.headers.origin);
    rec.draft = rec.draft && typeof rec.draft === "object" ? { ...rec.draft } : {};
    if (bizName) rec.draft.bizName = bizName;
    if (hasFirst) rec.draft.first = first;
    rec.updatedAt = new Date().toISOString();
    noteBuild(account, code, rec.draft, { at: rec.updatedAt, ...(rec.pageSlug ? { slug: rec.pageSlug } : {}) });
    await saveAccount(account);
    await writeJson("drafts/" + code + ".json", rec);
    return withCors(json(200, { ok: true, code, bizName: rec.draft.bizName || "", first: rec.draft.first || "", updatedAt: rec.updatedAt }), req.headers && req.headers.origin);
  }

  const customerPost=route.match(/^(booking|cancel)\/([a-f0-9]{20,80})$/i);
  if(method==="POST"&&customerPost){
    const customerKind=customerPost[1].toLowerCase(),token=customerPost[2],hit=await customerBooking(token);
    if(!hit)return bookingPage(token,null,null,origin);
    const {account,rows,row}=hit;
    if(customerKind==='cancel'&&body.action&&body.action!=='cancel')return json(400,{ok:false,error:'action'});
    if(customerKind==='booking'&&(body.action==='accept-quote'||body.action==='question')){
      const result=body.action==='accept-quote'?await acceptJobQuote(account,row,body,origin):await appendPrivateMessage(account,row,body,origin,'customer',clientIp(req));
      if(!result.error)await saveRequests(account.id,rows);
      return body.json===true?json(result.status||200,{ok:!result.error,...result,status:row.status,quoteStatus:quoteStatus(row),quoteRevision:row.quote?.revision||0}):bookingPage(token,row,account,origin,result.message,result.status||200);
    }
    if(row.kind==='inquiry')return bookingPage(token,row,account,origin,'Questions do not create bookings. Visit the business page to request a job.',409);
    if(body.action==="cancel-series"){
      const result=await cancelSeries(account,rows,row,origin,"customer");
      if(result.error)return bookingPage(token,row,account,origin,result.message,result.status);
      await saveRequests(account.id,rows);
      return bookingPage(token,row,account,origin,result.cancelled?"Cancelled "+result.cancelled+" remaining visits. Cancellation notices have been queued for you and the family.":"There are no future, uncompleted visits left to cancel.");
    }
    if(customerKind==="cancel"||body.action==="cancel"){
      if(row.status==="done")return bookingPage(token,row,account,origin,"Completed jobs cannot be cancelled.",409);
      if(row.status!=="cancelled"){await cancelBooking(account,row,origin,"customer");await saveRequests(account.id,rows);}
      return bookingPage(token,row,account,origin,"Cancelled. Cancellation email notices have been queued for you and the family.");
    }
    if(body.action!=="reschedule")return json(400,{ok:false,error:"action"});
    if(["cancelled","done","held"].includes(row.status))return bookingPage(token,row,account,origin,"This booking cannot be rescheduled.",409);
    const start=String(body.start||"").trim(),instant=jobInstant(start,tzOf(account));
    const today=wallIn(Date.now(),tzOf(account)).slice(0,10);
    if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(start)||instant==null||wallIn(instant,tzOf(account))!==start||start.slice(0,10)<=today||start.slice(0,10)>wallIn(Date.now()+120*864e5,tzOf(account)).slice(0,10))return bookingPage(token,row,account,origin,"Choose a valid time from tomorrow through the next 120 days.",400);
    if(start===row.invite?.start)return bookingPage(token,row,account,origin,"That is already your appointment time.",400);
    if(row.reschedule){
      return bookingPage(token,row,account,origin,row.reschedule.start===start?"This time change is already waiting for the parent’s approval.":"A time change is already waiting for approval.",row.reschedule.start===start?200:409);
    }
    if(sameTime(rows,start,{slug:row.slug,gearBusinessId:row.gearBusinessId,skip:row.id}).length)return bookingPage(token,row,account,origin,"That time is already booked. Please choose another time.",409);
    if(await countKey(counterKey("reschedule",token),30))return bookingPage(token,row,account,origin,"Too many time-change requests today. Please try again tomorrow.",429);
    row.reschedule={start,when:new Intl.DateTimeFormat("en-US",{timeZone:tzOf(account),weekday:"short",month:"long",day:"numeric",year:"numeric",hour:"numeric",minute:"2-digit"}).format(new Date(instant)),requestedAt:new Date().toISOString()};
    const action=siteOrigin(origin)+"/api/job/"+row.actionToken;
    const lead=(row.firstName||"A customer")+" requested "+row.reschedule.when+" ("+tzOf(account)+") for "+row.service+". The current appointment stays in place until you approve.";
    await sendMail({to:account.email,ownerId:account.id,replyTo:supportReply(),forParent:true,origin,subject:"New time requested: "+row.service,text:lead+"\n\nReview: "+action,html:'<p>'+mailEscape(lead)+'</p><p><a href="'+mailEscape(action)+'">Review time change</a></p>'});
    const customer=contactEmail(row.fields?.contact),manage=manageBits(row,origin);
    if(customer&&customer!==String(account.email).toLowerCase())await sendMail({to:customer,ownerId:account.id,replyTo:supportReply(),subject:"Your time change is awaiting approval",text:lead+"\n\n"+manage.text,html:'<p>'+mailEscape(lead)+'</p>'+manage.html});
    await saveRequests(account.id,rows);
    return bookingPage(token,row,account,origin,"Time change requested. The parent must approve it; your current appointment remains in place.");
  }

  if (method === "GET" && route === "plans") {
    const season = seasonOffer();
    const year = yearOffer();
    return withCors(json(200, {
      ok: true,
      free: trialBlurb(),
      plans: [
        { id: "season", price: PLANS.season.label, amount: PLANS.season.amount, name: season.name, ends: season.end, endsLabel: niceDate(season.end), includes: season.includes },
        { id: "year", price: PLANS.year.label, amount: PLANS.year.amount, name: year.name, ends: year.end, endsLabel: niceDate(year.end), includes: year.includes }
      ]
    }), req.headers && req.headers.origin);
  }

  if (method === "GET" && route === "playtest") {
    const account = await me();
    if (!account || !account.emailVerifiedAt) return withCors(json(401, { ok: false, error: "auth", message: PLAYTEST_MESSAGES.auth }), req.headers && req.headers.origin);
    const rec = await readJson(playtestKey());
    return withCors(json(200, { ok: true, used: playtestUsedCount(rec), max: PLAYTEST_MAX, expires: new Date(playtestExpiresAt()).toISOString() }), req.headers && req.headers.origin);
  }

  if (method === "POST" && route === "playtest") {
    const account = await me();
    if (!account || !account.emailVerifiedAt) return withCors(json(401, { ok: false, error: "auth", message: PLAYTEST_MESSAGES.auth }), req.headers && req.headers.origin);
    if (body.consent !== true) return withCors(json(400, { ok: false, error: "consent", message: PLAYTEST_MESSAGES.consent }), req.headers && req.headers.origin);
    const result = await redeemPlaytest(account, body.code);
    const status = result.ok ? 200 : result.error === "auth" ? 401 : result.error === "used" ? 409 : 400;
    return withCors(json(status, result), req.headers && req.headers.origin);
  }

  if (method === "POST" && route === "venmo") {
    const account = await me();
    if (!account) return withCors(json(401, { ok: false, error: "auth" }), req.headers && req.headers.origin);
    const typed = String(body.venmo || "").trim();
    const name = cleanVenmo(typed);
    if (typed && !name) return withCors(json(400, { ok: false, error: "venmo", message: "Use letters, numbers, - and _ only." }), req.headers && req.headers.origin);
    account.venmo = name;
    await saveAccount(account);
    return withCors(json(200, { ok: true, venmo: name }), req.headers && req.headers.origin);
  }

  if (method === "POST" && route === "share") {
    const account = await me();
    if (!account) return withCors(json(401, { ok: false, error: "auth" }), req.headers && req.headers.origin);
    account.shareStreet = body.on === true;
    await saveAccount(account);
    return withCors(json(200, { ok: true, shareStreet: account.shareStreet }), req.headers && req.headers.origin);
  }

  if(method==="POST"&&route==="my-jobs/cancel-request"){
    const code=String(body.code||"").trim().toLowerCase();
    let account=null;
    if(/^[a-z0-9]{8}$/.test(code)){
      const id=await(await store()).get("jobcode/"+code);
      if(id)account=await readJson("accounts/"+id.trim()+".json");
      else {const draft=await readJson("drafts/"+code+".json");if(draft?.accountId)account=await readJson("accounts/"+draft.accountId+".json");}
    }
    if(!account){const limited=await countKey(counterKey("codemiss",clientIp(req)),CODE_MISS_LIMIT);return json(limited?429:401,{ok:false,error:limited?"limit":"auth"});}
    if(await countKey(counterKey("kidcancel",clientIp(req)),120))return json(429,{ok:false,error:"limit"});
    const rows=await loadRequests(account.id),row=rows.find(r=>r.id===body.id);
    if(!row)return json(404,{ok:false,error:"missing"});
    if(!["new","confirmed"].includes(row.status))return json(409,{ok:false,error:"status",message:"This job is already finished or cancelled."});
    if(!row.cancelRequestedAt){
      row.cancelRequestedAt=new Date().toISOString();
      const action=siteOrigin(origin)+"/api/job/"+row.actionToken;
      const lead=(row.kid||"Your kid")+" asked you to cancel "+row.service+" · "+row.when+". The booking is still active until you decide.";
      await sendMail({to:account.email,ownerId:account.id,replyTo:supportReply(),forParent:true,origin,subject:"Your kid asked to cancel a job",text:lead+"\n\nReview: "+action,html:'<p>'+mailEscape(lead)+'</p><p><a href="'+mailEscape(action)+'">Review cancellation request</a></p>'});
      await saveRequests(account.id,rows);
    }
    return json(200,{ok:true,status:row.status,message:"Your parent has been asked. The job stays active until your parent cancels it."});
  }

  if (method === "GET" && route === "my-jobs") {
    let account = await me();
    const parentSession = account;
    const code = String((req.query && req.query.get && req.query.get("code")) || "").trim().toLowerCase();
    if (!account && /^[a-z0-9]{8}$/.test(code)) {
      const id = await (await store()).get("jobcode/" + code);
      if (id) account = await readJson("accounts/" + id.trim() + ".json");
      if (!account) {
        const draft = await readJson("drafts/" + code + ".json");
        if (draft && draft.accountId) account = await readJson("accounts/" + draft.accountId + ".json");
      }
    }
    if (!account) {
      if (code && await countKey(counterKey("codemiss", clientIp(req)), CODE_MISS_LIMIT)) return withCors(json(429, { ok: false, error: "limit" }), req.headers && req.headers.origin);
      return withCors(json(401, { ok: false, error: "auth" }), req.headers && req.headers.origin);
    }
    const rows = await loadRequests(account.id);
    const jobs = rows.filter(row=>parentSession||row.kind!=='inquiry').map((row) => {
      const job = kidJob(row, account);
      job.canAskCancel = !parentSession && ["new","confirmed"].includes(row.status);
      if (parentSession && parentSession.id === account.id && row.actionToken && row.status !== "held") {
        job.action = row.actionToken;
        job.detailsUrl=siteOrigin(origin)+'/api/job/'+row.actionToken;
        job.inquiry=row.kind==='inquiry';
        job.quoteStatus=quoteStatus(row);
        job.quoteRevision=row.quote?.revision||0;
        job.unreadMessages=parentUnread(row);
        const hint=repeatOffer(row);
        if(hint&&!row.reschedule)job.recurrence={...hint,start:row.invite.start};
        const clash=clashNote(rows,row);
        if(clash)job.clash=clash;
        const phoneOnly=customerPhoneOnly(row);
        if(phoneOnly){job.customerPhone=phoneOnly;job.phoneOnly=true;}
      }
      return job;
    });
    // The parent can filter every child, including a page with no current
    // requests. Page metadata already stores the public names; never open
    // the much larger website HTML just to draw a filter.
    const businesses = new Map();
    if (parentSession && parentSession.id === account.id) {
      const pages = await Promise.all(slugsOf(account).slice(0,MAX_PAGES_PER_ACCOUNT).map(async key => ({key,meta:await readJson("pages/"+key+".json")})));
      for (const {key,meta} of pages) {
        if (!meta || meta.accountId !== account.id) continue;
        const booked = jobs.find(job => job.businessKey === key);
        businesses.set(key, {key, kid:String(meta.names?.first || booked?.kid || "").slice(0,40), business:String(meta.names?.biz || booked?.business || meta.card?.title || key).slice(0,80)});
      }
    }
    // Retained requests can outlive a renamed or unpublished page. Keep
    // their filter available, without including another family's pages.
    for (const job of jobs) if (job.businessKey && !businesses.has(job.businessKey)) businesses.set(job.businessKey,{key:job.businessKey,kid:job.kid,business:job.business});
    const fresh = jobs.filter((row) => row.status === "new").length;
    return withCors(json(200, { ok: true, parentAuthenticated:!!parentSession, jobs, businesses:[...businesses.values()], fresh, shareStreet: !!account.shareStreet }), req.headers && req.headers.origin);
  }

  const jobAct = route.match(/^job\/([a-f0-9]{16,80})$/i);
  if (jobAct && (method === "GET" || method === "POST")) {
    const pointer = await (await store()).get("jobact/" + jobAct[1]);
    const parts = String(pointer || "").split(":");
    const account = parts[0] ? await readJson("accounts/" + parts[0] + ".json") : null;
    const rows = account ? await loadRequests(account.id) : [];
    const row = rows.find((item) => item.id === parts[1]);
    if (!account || !row) return finishedPage("This request is no longer stored. Requests are deleted about 30 days after the scheduled job, or arrival if undated.");
    if (row.status === "held") {
      const heldMsg = "Pick a plan in your parent account to unlock this booking request.";
      if (method === "POST" && String(body.status || "") === "approve-series") {
        return body.json === true
          ? json(409, { ok: false, error: "held", message: heldMsg })
          : shell(409, "Unlock booking request", `<h1>Unlock this booking request</h1><p>${mailEscape(heldMsg)}</p><p><a class="hb-btn" href="${mailEscape(accountUrl(origin))}">Open parent account</a></p>`);
      }
      const wantsJson = body.json === true || (method === "POST" && !String(req.headers && req.headers["content-type"] || "").includes("application/x-www-form-urlencoded"));
      if (wantsJson) return json(402, { ok: false, error: "plan_required", message: heldMsg });
      return shell(402, "Unlock booking request", `<h1>Unlock this booking request</h1><p>This request for ${mailEscape(row.service || "a job")} (${mailEscape(row.when || "requested time")}) is being held because your free trial ended. The neighbor’s contact details and address stay hidden until you pick a plan.</p><p><a class="hb-btn" href="${mailEscape(accountUrl(origin))}">Open parent account</a></p>`);
    }
    let updateMessage="";
    if (method === "POST") {
      if(['send-quote','reply','close-inquiry'].includes(body.action)){
        let result;
        if(body.action==='send-quote')result=await sendJobQuote(account,row,body,origin);
        else if(body.action==='reply')result=await appendPrivateMessage(account,row,body,origin,'parent',clientIp(req));
        else if(row.kind!=='inquiry')result={status:409,error:'kind',message:'Only a pre-booking question can be closed this way.'};
        else {
          if(row.status!=='closed'){
            row.status='closed';
            await neighborNotice(account,row,origin,{subject:'Your question is closed',lead:'The parent closed this pre-booking conversation. No job was booked. Visit the business page to start a new request.'});
          }
          result={ok:true,message:'Question closed. No job or calendar appointment was created.'};
        }
        if(result.error)return body.json===true?json(result.status||400,{ok:false,...result}):shell(result.status||400,'Review request','<h1>Review request</h1><p role="alert">'+mailEscape(result.message)+'</p><p><a href="/api/job/'+row.actionToken+'">Back to the request</a></p>');
        updateMessage=result.message;
      }else{
      const next=String(body.status||"");
      const jobFail=(st,err,msg)=>body.json===true?json(st,{ok:false,error:err,...(msg?{message:msg}:{})}):shell(st,"Review booking",'<h1>Review booking</h1><p role="alert">'+mailEscape(msg||"Could not save that change. Go back and refresh the booking.")+'</p><p><a href="/api/job/'+row.actionToken+'">Back to booking</a></p>');
      if(row.kind==='inquiry')return jobFail(409,'inquiry','A question is not a booking. Reply or close the question; no calendar or completion is created.');
      if(!["confirmed","done","cancelled","accept-reschedule","decline-reschedule","keep-booking","approve-series","cancel-series"].includes(next))return jobFail(400,"status","Choose a valid booking action.");
      if(["cancelled","done"].includes(row.status)&&next!==row.status&&next!=="cancel-series")return jobFail(409,"terminal","This booking is already finished. Create a new request for another job.");
      if(['confirmed','done','approve-series','accept-reschedule'].includes(next)&&row.quote&&!quoteAccepted(row))return body.json===true?json(409,{ok:false,error:'quote',message:'The customer must accept the current quote revision first.'}):shell(409,'Quote needs acceptance','<h1>Quote needs acceptance</h1><p>The customer must accept the current quote revision before you confirm or finish this job.</p><p><a href="/api/job/'+row.actionToken+'">Review quote and questions</a></p>');
      // The parent may still take two jobs in one hour. They have to say so.
      if(body.both!==true&&body.both!=="1"){
        const clashFail=(message)=>body.json===true?json(409,{ok:false,error:"clash",message}):shell(409,"Two jobs at one time",'<h1>Two jobs at the same time?</h1><p role="alert">'+mailEscape(message)+'</p><p>Nothing has been confirmed yet.</p><form method="post"><input type="hidden" name="both" value="1">'+["start","count"].filter(k=>body[k]!=null).map(k=>'<input type="hidden" name="'+k+'" value="'+mailEscape(String(body[k]).slice(0,40))+'">').join("")+'<button name="status" value="'+next+'">Confirm anyway</button></form><p><a href="/api/job/'+row.actionToken+'">Go back</a></p>');
        const where={slug:row.slug,gearBusinessId:row.gearBusinessId,skip:row.id};
        if(next==="confirmed"&&row.status!=="confirmed"&&hasClock(row.when)){
          const clashes=sameTime(rows,row.invite?.start,where);
          if(clashes.length)return clashFail(clashMessage(row,clashes));
        }
        if(next==="accept-reschedule"&&row.reschedule&&body.start===row.reschedule.start){
          const clashes=sameTime(rows,row.reschedule.start,where);
          if(clashes.length)return clashFail(clashMessage(row,clashes));
        }
        if(next==="approve-series"&&repeatOffer(row)&&hasClock(row.when)){
          const starts=recurrencePlan(row,{count:Number(body.count),tz:tzOf(account)})?.starts||[];
          const clashes=[...new Set(starts.flatMap((start,i)=>i===0&&row.status==="confirmed"?[]:sameTime(rows,start,where)))];
          if(clashes.length)return clashFail(clashMessage(row,clashes).replace(" at that time: "," during these visits: "));
        }
      }
      await ensureBookingLink(row,account);
      if(next==="approve-series"||next==="cancel-series"){
        const result=next==="approve-series"?await approveSeries(account,rows,row,body,origin):await cancelSeries(account,rows,row,origin,"family");
        if(result.error)return body.json===true?json(result.status,{ok:false,error:result.error,message:result.message}):shell(result.status,"Review repeating visits",'<h1>Review repeating visits</h1><p>'+mailEscape(result.message)+'</p><p><a href="/api/job/'+row.actionToken+'">Back to booking</a></p>');
        updateMessage=next==="approve-series"?(result.repeated?"This repeating schedule is already approved.":"Approved "+result.total+" visits. Confirmation notices are queued for each visit."):(result.cancelled?"Cancelled "+result.cancelled+" future visits. Cancellation notices are queued.":"There are no future, uncompleted visits left to cancel.");
      }else if(next==="accept-reschedule"||next==="decline-reschedule"){
        if(!row.reschedule||body.start!==row.reschedule.start)return jobFail(409,"reschedule","The requested time has changed. Refresh and review it again.");
        if(next==="accept-reschedule"){
          const start=row.reschedule.start;
          if(jobInstant(start,tzOf(account))<=Date.now())return jobFail(409,"date","That requested time has passed. Ask the customer for another time.");
          row.when=row.reschedule.when;row.fields||={};row.fields.when=row.when;
          if(row.invite)row.invite.start=start;
          else {
            const id="b"+rand(8);row.calendarJobId=id;
            row.invite={uid:id+"@hustlebuilder.org",start,tz:tzOf(account),sequence:0,attendee:account.email};
            const jobs=await loadJobs(account.id,tzOf(account));jobs.push({id,source:"book",start,kid:row.kid,service:row.service,customer:row.firstName,address:row.address,createdAt:row.createdAt});await saveJobs(account.id,jobs,tzOf(account));
          }
          row.status="confirmed";row.reschedule=null;
          await syncBookingEvent(row,account,origin);await bookingNotices(account,row,origin,"rescheduled");
        }else{row.reschedule=null;await bookingNotices(account,row,origin,"declined");}
      }else if(next==="keep-booking"){
        row.cancelRequestedAt=null;
      }else if(next!==row.status){
        if(next==="cancelled")await cancelBooking(account,row,origin,"family");
        else {
          const previousStatus=row.status;
          row.status=next;
          if(next==="confirmed"){await syncBookingEvent(row,account,origin);await bookingNotices(account,row,origin,"confirmed");}
          if(next==="done"){row.reschedule=null;row.cancelRequestedAt=null;await syncBookingEvent(row,account,origin);if(!row.doneMailedAt){const told=await sendDoneNotice(account,row,origin);if(told)row.doneMailedAt=new Date().toISOString();}await recordGearCompletion(account,row,{previousStatus,parentAuthorized:true,origin});}
        }
      }
      updateMessage ||= next==="keep-booking"?"Kept the booking. Your kid can see that the request was cleared.":notificationMessage(row);
      }
      row.parentReadMessageId=row.thread?.at(-1)?.id||'';
      await saveRequests(account.id,rows);
      if(body.json===true)return json(200,{ok:true,status:row.status,message:updateMessage,quoteStatus:quoteStatus(row),quoteRevision:row.quote?.revision||0});
    }
    if(method==='GET'&&parentUnread(row)){
      row.parentReadMessageId=row.thread.at(-1).id;await saveRequests(account.id,rows);
    }
    if(row.kind==='inquiry')return shell(200,'Neighbor question',`<p><a href="/?jobs=1">View all family requests</a></p><h1>Question for ${mailEscape(row.business||'the parent')}</h1>${updateMessage?`<p role="status"><b>${mailEscape(updateMessage)}</b></p>`:""}<p>From ${mailEscape(row.firstName||'a neighbor')}. No job or calendar appointment was created.</p><p>Status: ${row.status==='closed'?'Closed':'Open question'}</p>${threadMarkup(row,{parent:true,requestId:rand(16)})}${row.status!=='closed'?'<form method="post"><button name="action" value="close-inquiry" class="alt">Close this question</button></form>':''}`);
    const title=row.status==="new"?"New request":row.status;
    const terminal=["cancelled","done"].includes(row.status);
    const repeat=repeatOffer(row);
    const visitNote=parentVisitNote(row);
    const quotePending=!!row.quote&&!quoteAccepted(row);
    return shell(200,title,`<p><a href="/?jobs=1">View all family bookings</a></p>
<h1>${mailEscape(row.service||"A job")}</h1>
${updateMessage?`<p role="status"><b>${mailEscape(updateMessage)}</b></p>`:""}
<p>${mailEscape([row.kid,row.business].filter(Boolean).join(" · "))}</p>
<p>${mailEscape(row.firstName||"Neighbor")} · ${mailEscape(row.when||"")}</p>
<p>Status: <b>${mailEscape(row.status)}</b></p>
${clashNote(rows,row)?'<p role="note"><b>Same time as another job.</b> '+mailEscape(clashNote(rows,row))+'</p>':""}
${row.series?`<p>Visit ${Number(row.series.index)} of ${Number(row.series.total)} in the approved repeating schedule. Each visit can be changed separately.</p><form method="post"><p>Cancel all future, uncompleted visits in this schedule. Completed visits and other bookings stay as they are.</p><button name="status" value="cancel-series" class="alt">Cancel remaining visits</button></form>`:""}
<p>${mailEscape(row.fields?.contact||"")}<br>${mailEscape(row.address||"")}</p>
${visitNote?'<h2>Visit details</h2><p>'+mailEscape(visitNote).replace(/\n/g,"<br>")+'</p>':""}
${quoteMarkup(row,{parent:true,canQuote:!!contactEmail(row.fields?.contact),requestId:rand(16)})}
${threadMarkup(row,{parent:true,requestId:rand(16)})}
${row.cancelRequestedAt&&!terminal?'<p><b>Your kid asked to cancel this job.</b> The booking stays active until you decide.</p>':""}
${row.reschedule&&!terminal?`<h2>Time change requested</h2><p>${mailEscape(row.reschedule.when)} (${mailEscape(tzOf(account))}). The original appointment stays in place until you approve.</p>
<form method="post"><input type="hidden" name="start" value="${mailEscape(row.reschedule.start)}"><button name="status" value="accept-reschedule"${quotePending?' disabled':''}>Accept new time</button><button name="status" value="decline-reschedule" class="alt">Keep original time</button></form>`:""}
${repeat&&!row.reschedule?`<h2>Approve repeating visits</h2><form method="post"><input type="hidden" name="start" value="${mailEscape(row.invite.start)}"><p>${mailEscape(repeat.label)}. Nothing repeats until you approve. The selected schedule includes this first visit at ${mailEscape(row.when)} (${mailEscape(tzOf(account))}).</p>${repeat.requiresCount?`<label>Total visits, including this first one<select name="count">${Array.from({length:7},(_,i)=>i+2).map(n=>'<option value="'+n+'"'+(n===4?' selected':'')+'>'+n+' visits</option>').join("")}</select></label>`:`<p>One visit each day from ${mailEscape(row.fields?.awayFrom||"")} through ${mailEscape(row.fields?.awayTo||"")}, at the selected time. Approve 2–14 days at once.</p>`}<p>Each visit gets its own calendar entry and confirmation notice. You or the customer can cancel one visit or the remaining visits.</p><button name="status" value="approve-series"${quotePending?' disabled':''}>Approve repeating visits</button></form>`:""}
${!terminal?`<p>Confirm, finish, or cancel here. Email notices are queued for email customers. Contact phone-only customers directly by call or text.</p>
<form method="post">${row.status!=="confirmed"?'<button name="status" value="confirmed"'+(quotePending?' disabled':'')+'>Confirm booking</button>':""}<button name="status" value="done"${quotePending?' disabled':''}>Mark done</button><button name="status" value="cancelled" class="alt">Cancel request</button>${row.cancelRequestedAt?'<button name="status" value="keep-booking" class="alt">Keep booking</button>':""}</form>`:"<p>This booking is finished. No further changes can be made.</p>"}`);
  }

  const renewGet = route.match(/^renew\/([a-f0-9]{16,80})$/i);
  if (method === "GET" && renewGet) {
    const id = await (await store()).get("renew/" + renewGet[1]);
    const account = id ? await readJson("accounts/" + id.trim() + ".json") : null;
    if (!account) return finishedPage("This renew link is no longer active. Open your account to see your plan.");
    if (comped(account)) {
      return shell(200, "You're covered", `<h1>You're covered</h1><p>This page is on the friends &amp; family plan — free, with no payment due. There is nothing to renew.</p><p><a href="${mailEscape(accountUrl(origin))}">Your account</a></p>`);
    }
    // Paying needs the signed-in parent, so the link never charges anything
    // by itself. It opens the account screen with the plan already picked;
    // the parent signs in if needed and taps Pay there.
    const planId = (req.query && req.query.get && req.query.get("plan")) === "year" ? "year" : "season";
    return redirect((origin || "") + "/?account=1&plan=" + planId);
  }

  if (method === "GET" && route === "book") {
    if (!allowBurst("bookbusy", clientIp(req), 300)) return rateLimitedResp(req.headers && req.headers.origin);
    let slug = String((req.query && req.query.get && req.query.get("busy")) || "").trim().toLowerCase();
    if (!slug || checkSlug(slug)) return withCors(json(200, { ok: true, busy: [] }), req.headers && req.headers.origin);
    let meta = await readJson("pages/" + slug + ".json");
    const owner = meta?.accountId, seen = new Set([slug]);
    for (let hops = 0; meta?.status === "redirect" && hops < 8; hops++) {
      if (Date.parse(meta.until || "") <= Date.now() || checkSlug(meta.to) || seen.has(meta.to)) { meta = null; break; }
      slug = meta.to; seen.add(slug); meta = await readJson("pages/" + slug + ".json");
      if (meta?.accountId !== owner) { meta = null; break; }
    }
    if (!meta || meta.status !== "live" || !meta.accountId) return withCors(json(200, { ok: true, busy: [] }), req.headers && req.headers.origin);
    const rows = await loadRequests(meta.accountId);
    const busy = busyTimes(rows, slug, meta);
    return withCors(json(200, { ok: true, busy }), req.headers && req.headers.origin);
  }

  if (method === "POST" && route === "book") {
    let slug=String(body.slug||'').trim().toLowerCase();
    if(checkSlug(slug))return json(400,{ok:false,error:'slug'});
    let meta=await readJson('pages/'+slug+'.json');
    const owner=meta?.accountId,seen=new Set([slug]);
    for(let hops=0;meta?.status==='redirect'&&hops<8;hops++){
      if(Date.parse(meta.until||'')<=Date.now()||checkSlug(meta.to)||seen.has(meta.to))return json(404,{ok:false,error:'missing'});
      slug=meta.to;seen.add(slug);meta=await readJson('pages/'+slug+'.json');
      if(meta?.accountId!==owner)return json(404,{ok:false,error:'missing'});
    }
    if(!meta||meta.status!=='live')return json(404,{ok:false,error:'missing'});
    const account = await readJson("accounts/" + meta.accountId + ".json");
    if (!account) return withCors(json(404, { ok: false, error: "missing" }), req.headers && req.headers.origin);
    if (body.kind === "review") return withCors(await takeReview(body, { slug, meta, account, req, origin }), req.headers && req.headers.origin);
    if (onBreak(account)) return withCors(json(403, { ok: false, error: "break", message: "This page is taking a break. Bookings are paused." }), req.headers && req.headers.origin);
    const ip = clientIp(req);
    const idempotency=String(body.requestId||'');
    if(idempotency && !/^[A-Za-z0-9_-]{16,80}$/.test(idempotency))return json(400,{ok:false,error:'request-id'});
    const payloadHash=sha(JSON.stringify(Object.fromEntries(Object.entries(body).filter(([key])=>!['t','hp','company','requestId','slug'].includes(key)).sort(([a],[b])=>a.localeCompare(b)))));
    const dedupe=idempotency?sha(slug+'|'+idempotency):sha(slug+'|'+ip+'|'+payloadHash+'|'+Math.floor(Date.now()/300000));
    const prior=await readJson('bookingids/'+account.id+'/'+dedupe);
    if(prior){if(prior.payloadHash!==payloadHash)return json(409,{ok:false,error:'request-id'});const previous=idempotency?(await loadRequests(account.id)).find(row=>row.id===prior.id):null;return json(200,{ok:true,held:prior.held,id:prior.id,duplicate:true,...(idempotency&&previous?.cancelToken?{manageUrl:bookingUrl(previous,origin)}:{})});}
    const hits = await bumpIp(ip);
    if (String(body.hp || body.company || "").trim()) return withCors(json(200, { ok: true }), req.headers && req.headers.origin);
    const waited = Number(body.t);
    if (!Number.isFinite(waited) || waited < MIN_FORM_MS) return withCors(json(400, { ok: false, error: "fast", message: "Wait a few seconds, then send it again." }), req.headers && req.headers.origin);
    if (hits > IP_LIMIT || await countKey(counterKey("bookpage", slug + "|" + ip), PAGE_IP_LIMIT)) return withCors(json(429, { ok: false, error: "limit" }), req.headers && req.headers.origin);
    const day = new Date().toISOString().slice(0, 10);
    if (meta.bookDay !== day) { meta.bookDay = day; meta.bookCount = 0; }
    if ((meta.bookCount || 0) >= 30) return withCors(json(429, { ok: false, error: "limit" }), req.headers && req.headers.origin);
    const clip = (v, n) => String(v || "").replace(/[\r\n]+/g, " ").trim().slice(0, n);
    const fields = {
      name: clip(body.name, 60),
      contact: clip(body.contact, 80),
      service: clip(body.service, 200),
      when: clip(body.when, 80),
      address: clip(body.address, 120),
      note: clip(body.note, 300),
      size: clip(body.size, 20),
      freq: clip(body.freq, 40),
      petKind: clip(body.petKind, 20),
      petCount: clip(body.petCount, 8),
      petNames: clip(body.petNames, 80),
      petSize: clip(body.petSize, 20),
      dayPart: clip(body.dayPart, 20),
      awayFrom: clip(body.awayFrom, 20),
      awayTo: clip(body.awayTo, 20),
      access: clip(body.access, 200)
    };
    const priceRaw = String(body.price || "").replace(/[^0-9.]/g, "");
    const priceNum = Number(priceRaw);
    if (priceRaw && Number.isFinite(priceNum) && priceNum > 0 && priceNum <= 999) fields.price = String(Math.round(priceNum * 100) / 100);
    const start = String(body.start || "").trim();
    if (!fields.name || !fields.address || !fields.contact || !fields.service || !(fields.when || start)) return withCors(json(400, { ok: false, error: "fields" }), req.headers && req.headers.origin);
    const startInstant = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(start) ? jobInstant(start, tzOf(account)) : null;
    if (start && startInstant != null && wallIn(startInstant, tzOf(account)) !== start) {
      return withCors(json(400, { ok: false, error: "date", message: "That time doesn’t exist on the daylight-saving change day. Pick a different time." }), req.headers && req.headers.origin);
    }
    const startOk = startInstant != null;
    if (start && startOk && start.slice(0, 10) <= wallIn(Date.now(), tzOf(account)).slice(0, 10)) {
      return withCors(json(400, { ok: false, error: "date", message: "Pick a day that is tomorrow or later." }), req.headers && req.headers.origin);
    }
    if (startOk && hasClock(fields.when)) {
      const rows = await loadRequests(account.id);
      if (sameTime(rows, start, { slug, gearBusinessId: meta.gearBusinessId }).length) {
        return withCors(json(409, { ok: false, error: "taken", message: "Someone just booked that time. Pick a different time or day, then send your request again.", busy: busyTimes(rows, slug, meta) }), req.headers && req.headers.origin);
      }
    }
    const blob = Object.values(fields).join(" ") + " " + start;
    const hitsWords = wordHits(blob);
    if (hitsWords.block) return withCors(json(400, { ok: false, error: "moderation", message: "That request has a word that is not allowed: \"" + hitsWords.block + "\"." }), req.headers && req.headers.origin);
    const petBits = [
      fields.petKind ? "Pet: " + fields.petKind + (fields.petCount ? " x" + fields.petCount : "") : "",
      fields.petNames ? "Pet names: " + fields.petNames : "",
      fields.petSize ? "Dog size: " + fields.petSize : "",
      fields.dayPart ? "Time of day: " + fields.dayPart : "",
      (fields.awayFrom || fields.awayTo) ? "Away: " + (fields.awayFrom || "?") + " to " + (fields.awayTo || "?") : "",
      fields.access ? "Access, parent only: " + fields.access : ""
    ].filter(Boolean);
    const jobNote = [fields.note, petBits.join(". ")].filter(Boolean).join(" | ").slice(0, 500);
    const titled = jobTitle(fields.service, fields.note);
    const names = await siteNames(slug, meta);
    const identity = bookingIdentity({kid:names.first?firstName(names.first):"",business:names.biz,slug});
    const job = startOk ? {
      id: "b" + rand(8),
      source: "book",
      service: titled,
      customer: fields.name,
      kid: names.first ? firstName(names.first) : "",
      business: names.biz || "",
      slug,
      address: fields.address,
      start,
      note: jobNote,
      createdAt: new Date().toISOString()
    } : null;
    const reply = contactEmail(fields.contact);
    const phone = contactPhone(fields.contact);
    const tel = phone ? "tel:+" + phone : "";
    const sms = phone ? "sms:+" + phone : "";
    const unread = reply ? "" : "Replies to this email aren't read; text or call the customer below.";
    const flagLine = hitsWords.flag ? "Check this one before you reply. The word \"" + hitsWords.flag + "\" was in the request." : "";
    const text = [
      unread,
      phone ? "Call: " + tel + "\nText: " + sms : "",
      reply ? "Email: " + reply : "",
      flagLine,
      "New booking request. Nothing is booked until you reply to the customer.",
      identity,
      "",
      "Name: " + fields.name,
      "Reach them at: " + fields.contact,
      "Job: " + titled,
      "When: " + fields.when,
      "Size: " + (fields.size || "not sure"),
      "How often: " + fields.freq,
      petBits.join("\n"),
      "Address: " + fields.address,
      "Note: " + (fields.note || "none"),
      "",
      "We keep the name, address, and time until about 30 days after the scheduled job for the family calendar. It is not a customer list."
    ].filter((line, i, arr) => line !== "" && !(line === "" && arr[i - 1] === "")).join("\n");
    const link = (href, label) => href ? "<a href=\"" + mailEscape(href) + "\" style=\"font-weight:700\">" + mailEscape(label) + "</a>" : "";
    const htmlMail = "<div style=\"font:18px/1.45 system-ui,sans-serif;color:#1d2226\">"
      + (unread ? "<p><b>" + mailEscape(unread) + "</b></p>" : "")
      + "<p>" + [link(tel, "Call " + fields.name), link(sms, "Text " + fields.name), link(reply ? "mailto:" + reply : "", reply ? "Email " + fields.name : "")].filter(Boolean).join(" &nbsp; ") + "</p>"
      + (flagLine ? "<p>" + mailEscape(flagLine) + "</p>" : "")
      + "<p>New booking request. Nothing is booked until you reply to the customer.</p>"
      + (identity ? "<p>" + mailEscape(identity) + "</p>" : "")
      + "<p>Name: " + mailEscape(fields.name) + "<br>Reach them at: " + mailEscape(fields.contact) + "<br>Job: " + mailEscape(titled) + "<br>When: " + mailEscape(fields.when) + "<br>Size: " + mailEscape(fields.size || "not sure") + "<br>How often: " + mailEscape(fields.freq || "not specified") + "<br>Address: " + mailEscape(fields.address) + "<br>Note: " + mailEscape(fields.note || "none")
      + (petBits.length ? "<br>" + petBits.map(mailEscape).join("<br>") : "") + "</p>"
      + "<p>We keep the name, address, and time until about 30 days after the scheduled job for the family calendar.</p>"
      + "</div>";
    if (!account.renewToken) account.renewToken = rand(16);
    await (await store()).put("renew/" + account.renewToken, account.id);
    const links = payLinks(origin, account);
    const used = await trialCount(account.email);
    const mode = (paid(account) || inGrace(account)) ? "paid" : (trialClockOpen(account) ? "trial" : "hold");
    const requestId = "r" + rand(8);
    const actionToken = rand(12);
    const actionUrl = (origin || "") + "/api/job/" + actionToken;
    const summary = job ? inviteSummary(names.first, titled, fields.name) : "";
    const description = job ? [job.note, "Mark confirmed or done: " + actionUrl].filter(Boolean).join("\n") : "";
    const ics = job ? bookingInviteIcs({
      id: job.id, start: job.start, tz: tzOf(account), summary,
      location: fields.address, description, attendee: account.email, sequence: 0, method: "REQUEST"
    }) : "";
    const row = {
      id: requestId,
      actionToken,
      slug,
      gearBusinessId:meta.gearBusinessId,
      parentEmail: account.email,
      replyTo: reply || supportReply(),
      firstName: firstName(fields.name),
      kid: names.first ? firstName(names.first) : "",
      business: names.biz || "",
      service: titled,
      when: fields.when || start,
      address: fields.address,
      status: mode === "hold" ? "held" : "new",
      fields,
      ics,
      invite: job ? {
        uid: job.id + "@hustlebuilder.org", sequence: 0, start: job.start, tz: tzOf(account),
        summary, location: fields.address, description, attendee: account.email
      } : null,
      calJob: job,
      calendarJobId:job?.id||null,
      idempotencyKey:dedupe,
      createdAt: new Date().toISOString()
    };
    await ensureBookingLink(row,account);
    await (await store()).put("jobact/" + actionToken, account.id + ":" + requestId);
    const rows = await loadRequests(account.id);
    rows.push(row);
    await saveRequests(account.id, rows);
    await writeJson('bookingids/'+account.id+'/'+dedupe,{id:requestId,payloadHash,held:mode==='hold',createdAt:new Date().toISOString()});
    meta.bookCount=(meta.bookCount||0)+1;
    await writeJson('pages/'+slug+'.json',meta);
    if (mode === "hold") {
      const heldText = "You have a new request waiting. Pay to unlock it.\n\n" + (identity ? identity + "\n\n" : "") + row.firstName + " asked for " + titled + (fields.when ? " on " + fields.when : "") + ".\n\nThe street, email, and phone stay hidden until you pay.\n\n" + PLANS.season.label + " season:\n" + links.season + "\n\n" + PLANS.year.label + " year:\n" + links.year + "\n";
      const held = await sendMail({
        to: account.email,
        replyTo: supportReply(),
        forParent: true,
        origin,
        subject: "You have a new request waiting",
        text: heldText,
        html: "<div style=\"font:18px/1.45 system-ui,sans-serif\"><p><b>You have a new request waiting. Pay to unlock it.</b></p>" + (identity ? "<p>" + mailEscape(identity) + "</p>" : "") + "<p>" + mailEscape(row.firstName) + " asked for " + mailEscape(titled) + (fields.when ? " on " + mailEscape(fields.when) : "") + ".</p><p><a href=\"" + mailEscape(links.season) + "\">Pay " + PLANS.season.label + " for the season</a><br><a href=\"" + mailEscape(links.year) + "\">Pay " + PLANS.year.label + " for the year</a></p></div>"
      });
      if (!held.ok) return withCors(json(503, { ok: false, error: "mail" }), req.headers && req.headers.origin);
      return withCors(json(200, { ok: true, held: true, manageUrl:bookingUrl(row,origin) }), req.headers && req.headers.origin);
    }
    const bookedFeed = await ensurePageFeed(account, slug);
    await savePublicEvent(row, account, origin);
    const pitch = calendarPitch(origin, bookedFeed.token);
    const add = eventMailBits(origin, row.publicEvent?{...row.publicEvent,manageUrl:actionUrl}:null);
    const fullText = text + "\n\n" + add.text + "\nMark it confirmed or done:\n" + actionUrl + (pitch.text ? "\n\n" + pitch.text : "");
    const fullHtml = htmlMail.replace("</div>", "<p><a href=\"" + mailEscape(actionUrl) + "\">Mark confirmed or done</a></p>" + add.html + pitch.html + "</div>");
    const mailed = await sendMail({
      to: account.email,
      replyTo: reply || supportReply(),
      forParent: true,
      origin,
      subject: (hitsWords.flag ? "Check this booking: " : "Booking request: ") + (titled || "a job"),
      text: fullText, html: fullHtml, ics
    });
    if (!mailed.ok) return withCors(json(503, { ok: false, error: "mail" }), req.headers && req.headers.origin);
    await noteFunnel("booking_sent");
    if (job) {
      const jobs = await loadJobs(account.id, tzOf(account));
      jobs.push(job);
      await saveJobs(account.id, jobs, tzOf(account));
      row.calJob = null;
      await saveRequests(account.id, rows);
    }
    if (mode === "trial") {
      const next = used + 1;
      await setTrialCount(account.email, next);

    }

    if (reply) await notifyNeighbor({ origin, reply, fields, account, requestId, slug, event: row.publicEvent, venmo: venmoBits(account, row, { afterJob: true }) });
    return withCors(json(200, { ok: true, trialLeft: undefined, manageUrl:bookingUrl(row,origin) }), req.headers && req.headers.origin);
  }

  if ((method === "POST" || method === "DELETE") && route === "jobs") {
    const account = await me();
    if (!account) return withCors(json(401, { ok: false, error: "auth" }), req.headers && req.headers.origin);
    if (method === "DELETE") {
      const id = String(body.id || "");
      if (!/^[A-Za-z0-9_-]{6,80}$/.test(id)) return withCors(json(400, { ok: false, error: "id" }), req.headers && req.headers.origin);
      const jobs = (await loadJobs(account.id, tzOf(account))).filter((j) => j.id !== id);
      await saveJobs(account.id, jobs, tzOf(account));
      return withCors(json(200, { ok: true }), req.headers && req.headers.origin);
    }
    if (body.replaceDevice === true) {
      const incoming = Array.isArray(body.jobs) ? body.jobs.slice(0, 60) : null;
      if (!incoming) return withCors(json(400, { ok: false, error: "jobs" }), req.headers && req.headers.origin);
      const device = [];
      const allowed = slugsOf(account);
      for (const raw of incoming) {
        const job = cleanDeviceJob(raw, allowed);
        if (job) device.push(job);
      }
      const kept = (await loadJobs(account.id)).filter((j) => j.source !== "device");
      await saveJobs(account.id, kept.concat(device));
      return withCors(json(200, { ok: true, count: device.length }), req.headers && req.headers.origin);
    }
    const job = cleanDeviceJob(body, slugsOf(account));
    if (!job) return withCors(json(400, { ok: false, error: "job" }), req.headers && req.headers.origin);
    const jobs = await loadJobs(account.id);
    const prev = jobs.find((j) => j.id === job.id);
    if (prev && prev.source === "book") return withCors(json(409, { ok: false, error: "book" }), req.headers && req.headers.origin);
    if (prev && prev.createdAt) job.createdAt = prev.createdAt;
    if (prev && prev.slug && !job.slug) job.slug = prev.slug;
    if (prev && prev.kid && !job.kid) job.kid = prev.kid;
    const next = jobs.filter((j) => j.id !== job.id);
    next.push(job);
    await saveJobs(account.id, next);
    return withCors(json(200, { ok: true, id: job.id }), req.headers && req.headers.origin);
  }

  if (method === "POST" && route === "cal/reset") {
    const account = await me();
    if (!account) return withCors(json(401, { ok: false, error: "auth" }), req.headers && req.headers.origin);
    const feed = await resetCalToken(account, body.slug);
    const calendars = await calendarList(account, origin || "");
    const picked = calendars.find((item) => item.slug === feed.slug) || null;
    const links = picked || { ...feedLinks(origin || "", feed.token), name: "Hustle Jobs", slug: feed.slug };
    return withCors(json(200, { ok: true, calUrl: links.calUrl, calWebcal: links.calWebcal, calGoogle: links.calGoogle, calSubscribe: links.calSubscribe, calName: links.name || "Hustle Jobs", calSlug: feed.slug, calendars }), req.headers && req.headers.origin);
  }

  const reportReasons = {
    fake: "It is not a real kid business",
    personal: "It has personal information",
    unsafe: "It has a rude or unsafe word",
    other: "Something else"
  };
  function reportForm(slug, note) {
    const choices = Object.entries(reportReasons).map(([id, label]) => `<label style="display:block;margin:10px 0"><input type="radio" name="reason" value="${id}" required> ${label}</label>`).join("");
    return shell(200, "Report this page", `<h1>Report this page</h1><p>Tell us what is wrong. You do not need an account.</p>${note ? `<p><b>${mailEscape(note)}</b></p>` : ""}<form method="post" action="/api/report"><input type="hidden" name="slug" value="${mailEscape(slug)}">${choices}<label style="display:block;margin:14px 0">Anything else? (optional)<textarea name="details" maxlength="500" rows="4"></textarea></label><button type="submit">Send</button></form>`);
  }
  const reportGet = route.match(/^report\/([a-z0-9][a-z0-9-]{1,40})$/);
  if (method === "GET" && reportGet) {
    const meta = await readJson("pages/" + reportGet[1] + ".json");
    if (!meta) return finishedPage("That page is not here.");
    return reportForm(reportGet[1], "");
  }
  if (method === "POST" && route === "report") {
    const slug = String(body.slug || "").trim().toLowerCase();
    const reason = reportReasons[body.reason] ? body.reason : "";
    const details = String(body.details || "").replace(/[\r\n]+/g, " ").trim().slice(0, 500);
    const asJson = String(req.body || "").trim().startsWith("{");
    const reply = (status, payload, note) => asJson ? withCors(json(status, payload), req.headers && req.headers.origin) : reportForm(slug, note || payload.message || "");
    if (!reason) return reply(400, { ok: false, error: "reason" }, "Pick a reason, then send it.");
    const meta = await readJson("pages/" + slug + ".json");
    if (!meta) return reply(404, { ok: false, error: "missing" }, "That page is not here.");
    const day = new Date().toISOString().slice(0, 10);
    const ip = clientIp(req) || "unknown";
    if (await countKey(counterKey("reportip", ip), 8)) return reply(429, { ok: false, error: "limit" }, "That's enough reports for today.");
    meta.reports = Array.isArray(meta.reports) ? meta.reports : [];
    const mark = sha(ip).slice(0, 16);
    const freshReport = !meta.reports.some((item) => item.ip === mark);
    if (freshReport) {
      meta.reports.push({ ip: mark, reason, at: new Date().toISOString() });
      await sendMail({
        to: SUPPORT_EMAIL,
        replyTo: supportReply() || SUPPORT_EMAIL,
        subject: "Page report: " + slug,
        text: "Page: " + slug + "\nReason: " + reportReasons[reason] + "\nDetails: " + (details || "none") + "\n",
        html: "<p style=\"font:18px/1.5 system-ui,sans-serif\">Page: " + mailEscape(slug) + "<br>Reason: " + mailEscape(reportReasons[reason]) + "<br>Details: " + mailEscape(details || "none") + "</p>"
      });
      if (meta.reports.length >= 3 && meta.status === "live") {
        meta.status = "review";
        if (!meta.reviewMailed) {
          const account = meta.accountId ? await readJson("accounts/" + meta.accountId + ".json") : null;
          if (account && account.email) {
            await sendMail({
              to: account.email,
              replyTo: supportReply() || "support@hustlebuilder.org",
              forParent: true,
              origin,
              subject: "We hid the page while we check a report",
              text: "A few people asked us to look at the page.\n\nWe hid it for now. The page and the draft are still saved. Nothing new will be booked while it is hidden.\n\nIf this was a mistake, reply to this email.\n",
              html: "<div style=\"font:18px/1.5 system-ui,sans-serif\"><p>A few people asked us to look at the page.</p><p>We hid it for now. The page and the draft are still saved. Nothing new will be booked while it is hidden.</p><p>If this was a mistake, reply to this email.</p></div>"
            });
          }
          meta.reviewMailed = true;
        }
      }
      await writeJson("pages/" + slug + ".json", meta);
    }
    if (asJson) return withCors(json(200, { ok: true, status: meta.status, reports: meta.reports.length }), req.headers && req.headers.origin);
    return shell(200, "Report sent", `<h1>Thanks</h1><p>We got your note. You can close this page.</p>`);
  }

  if (method === "GET" && adminRoute === "admin") {
    const secret = process.env.ADMIN_SECRET || "";
    if (!secret) return adminSetupPage();
    if (await adminAuthed(req.headers)) return await adminDashboardPage(origin, req.query);
    return adminLoginPage(200, "");
  }

  if (method === "POST" && adminRoute === "admin/login") {
    const secret = process.env.ADMIN_SECRET || "";
    if (!secret) return adminSetupPage();
    // Every try from one address counts, right or wrong: 10 an hour is plenty
    // for the operator and far too slow for guessing. Mirrors the countKey
    // limits on auth/start, with an hour bucket instead of a day.
    const hour = new Date().toISOString().slice(0, 13);
    if (await countKey(counterKey("adminip", clientIp(req), hour), 10)) return adminLoginPage(429, "Too many tries. Wait an hour, then try again.");
    if (!safeEqual(String(body.secret || ""), secret)) return adminLoginPage(401, "That password did not work.");
    const token = await issueAdminSession();
    return { status: 302, headers: { location: "/admin", "cache-control": "no-store", "set-cookie": adminCookieHeader(token) }, body: "" };
  }

  if (method === "POST" && adminRoute === "admin/logout") {
    await dropAdminSession(req.headers);
    return { status: 302, headers: { location: "/admin", "cache-control": "no-store", "set-cookie": clearAdminCookieHeader() }, body: "" };
  }

  // Refund a payment from the dashboard. GET shows what will happen and asks
  // for a second click; POST sends the money back through Stripe (when the
  // payment was a real one) and ends the plan that payment bought. A
  // payment made in test mode has nothing to send back, so only the plan ends.
  if ((method === "GET" || method === "POST") && adminRoute === "admin/refund") {
    const secret = process.env.ADMIN_SECRET || "";
    if (!secret) return adminSetupPage();
    const back = (note) => ({ status: 302, headers: { location: "/admin" + (note ? "?note=" + note : ""), "cache-control": "no-store" }, body: "" });
    if (!(await adminAuthed(req.headers))) return back("");
    const src = method === "GET" ? { id: req.query && req.query.get && req.query.get("id"), receipt: req.query && req.query.get && req.query.get("receipt") } : body;
    const id = String(src.id || ""), receiptId = String(src.receipt || "");
    if (!/^[a-f0-9]{8,32}$/.test(id) || !/^[a-z0-9-]{1,80}$/.test(receiptId)) return back("");
    const account = await readJson("accounts/" + id + ".json");
    const item = account && (account.receipts || []).find((r) => r && r.id === receiptId);
    if (!item || item.refundedAt) return back("refund-none");
    const age = Math.floor((Date.now() - Date.parse(item.at || "")) / 864e5);
    const earlier = (account.receipts || []).filter((r) => r && r.refundedAt).length;
    const real = String(item.id).startsWith("stripe-");
    if (method === "GET") {
      return html(200, `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Refund</title></head><body>
<main style="max-width:34rem;margin:2rem auto;font:17px/1.5 system-ui,sans-serif;padding:0 1rem">
<h1>Refund ${mailEscape(item.amountLabel || "")}?</h1>
<p><b>${mailEscape(account.email || "")}</b><br>${mailEscape(item.planName || item.plan || "Plan")} · paid ${mailEscape(niceDate(item.at))} (${age <= 0 ? "today" : age + " day" + (age === 1 ? "" : "s") + " ago"})</p>
<p>${age <= REFUND_DAYS ? "Inside the " + REFUND_DAYS + "-day money-back window." : "<b>Past the " + REFUND_DAYS + "-day window.</b> The terms do not require this refund; it is your call."}${earlier ? " This family has had " + earlier + " refund" + (earlier === 1 ? "" : "s") + " before." : ""}</p>
<p>${real ? "The full amount goes back to the card through Stripe." : "This was a test-mode payment, so there is no money to send back."} The plan it bought ends now and the family gets an email. The page returns to how it was before the payment; nothing is deleted.</p>
<form method="post" action="/admin/refund"><input type="hidden" name="id" value="${mailEscape(id)}"><input type="hidden" name="receipt" value="${mailEscape(receiptId)}">
<button type="submit" style="font:17px system-ui;padding:10px 16px">${real ? "Refund and end the plan" : "End the plan"}</button> &nbsp; <a href="/admin">Cancel</a></form>
</main></body></html>`);
    }
    if (real) {
      if (!process.env.STRIPE_SECRET_KEY) return back("refund-failed");
      const paymentIntent = await receiptPaymentIntent(account, item);
      if (!paymentIntent) return back("refund-failed");
      let ok = false;
      try {
        const params = new URLSearchParams({ payment_intent: paymentIntent, reason: "requested_by_customer" });
        const r = await stripeFetch("https://api.stripe.com/v1/refunds", { method: "POST", headers: { Authorization: "Bearer " + process.env.STRIPE_SECRET_KEY, "Content-Type": "application/x-www-form-urlencoded", "Idempotency-Key": "hb-refund-" + receiptId }, body: params, signal: AbortSignal.timeout(8000) });
        const data = await r.json().catch(() => ({}));
        // Already refunded in the Stripe dashboard counts as done.
        ok = r.ok || (data && data.error && data.error.code === "charge_already_refunded");
      } catch (e) { if (isStripeDefer(e)) throw e; ok = false; }
      if (!ok) return back("refund-failed");
      if (!item.paymentIntent) { item.paymentIntent = paymentIntent; await writeJson("payintents/" + paymentIntent + ".json", { accountId: account.id, receiptId }); }
    }
    await revokeReceipt(account, receiptId, "refund", origin);
    return back("refund-done");
  }

  // The one place a friends & family comp is granted or taken back. It
  // rides the dashboard's own admin session (never the bare secret, never
  // a public path): no session, no change, and no account data back.
  if (method === "POST" && adminRoute === "admin/comp") {
    const secret = process.env.ADMIN_SECRET || "";
    if (!secret) return adminSetupPage();
    const back = { status: 302, headers: { location: "/admin", "cache-control": "no-store" }, body: "" };
    if (!(await adminAuthed(req.headers))) return back;
    const id = String(body.id || "");
    if (!/^[a-f0-9]{8,32}$/.test(id)) return back;
    const account = await readJson("accounts/" + id + ".json");
    if (!account) return back;
    if (String(body.on || "") === "1") {
      account.comp = true;
      account.compAt = new Date().toISOString();
      await saveAccount(account);
      // Like a payment landing: requests held while the family was paused
      // for payment are released to the parent right away.
      await releaseHeld(account, origin);
    } else {
      delete account.comp;
      delete account.compAt;
      await saveAccount(account);
    }
    return back;
  }

  // Restore and take-down work two ways: from the dashboard's buttons (an
  // admin session cookie and a form post, answered with a redirect back),
  // or scripted with the x-admin-secret header and a JSON body.
  if (method === "POST" && (adminRoute === "admin/restore" || adminRoute === "admin/takedown")) {
    const secret = process.env.ADMIN_SECRET || "";
    const given = (req.headers && (req.headers["x-admin-secret"] || req.headers["X-Admin-Secret"])) || "";
    const viaForm = !given && !String(req.body || "").trim().startsWith("{");
    const back = { status: 302, headers: { location: "/admin", "cache-control": "no-store" }, body: "" };
    if (!secret) return viaForm ? adminSetupPage() : withCors(json(503, { ok: false, error: "admin" }), req.headers && req.headers.origin);
    const allowed = given ? safeEqual(given, secret) : await adminAuthed(req.headers);
    if (!allowed) return viaForm ? back : withCors(json(401, { ok: false, error: "admin" }), req.headers && req.headers.origin);
    const slug = String(body.slug || "").trim().toLowerCase();
    const meta = checkSlugShape(slug) ? await readJson("pages/" + slug + ".json") : null;
    if (!meta || meta.status === "redirect") return viaForm ? back : withCors(json(404, { ok: false, error: "missing" }), req.headers && req.headers.origin);
    if (adminRoute === "admin/takedown") {
      meta.status = "down";
      meta.downAt = new Date().toISOString();
      await writeJson("pages/" + slug + ".json", meta);
      return viaForm ? back : withCors(json(200, { ok: true, slug }), req.headers && req.headers.origin);
    }
    // Restore: a page hidden by reports goes live again; a page the operator
    // took down goes back to live (or to offline if the family removed it).
    if (meta.status === "review") meta.status = "live";
    else if (meta.status === "down") {
      meta.status = (await (await store()).get("pages/" + slug + ".html")) ? "live" : "offline";
      delete meta.downAt;
    }
    meta.reports = [];
    meta.reviewMailed = false;
    meta.restoredAt = new Date().toISOString();
    await writeJson("pages/" + slug + ".json", meta);
    return viaForm ? back : withCors(json(200, { ok: true, slug, status: meta.status }), req.headers && req.headers.origin);
  }

  if (method === "GET" && route === "account") {
    const account = await me();
    if (!account) {
      const optAuth = String(req.headers?.["x-hb-optional-auth"] || req.headers?.["X-HB-Optional-Auth"] || "") === "1";
      return withCors(json(optAuth ? 200 : 401, { ok: false, error: "auth" }), req.headers && req.headers.origin);
    }
    await ensureRenew(account);
    await saveAccount(account);
    const used = await trialCount(account.email);
    const sites = [];
    // Family plan: one card per page the account owns. Plan, trial, and
    // renewal fields are the account's single shared state, repeated on
    // each card as before; receipts ride on the first card only (they are
    // the family's, not a page's). Booking requests are stored per
    // account; newer rows name the page they came through, and rows
    // without a page name belong to the primary (first) card.
    const rows = await loadRequests(account.id);
    const ownedSlugs = slugsOf(account);
    const builds = await familyBuilds(account);
    if (builds.changed) await saveAccount(account);
    const buildFor = (slug, meta) => {
      const code = String(meta.draftCode || "");
      if (code && builds.list.some((b) => b.code === code)) return code;
      const hit = builds.list.find((b) => b.slug === slug);
      if (hit) return hit.code;
      // A page published before builds were tracked: match the build with
      // the same kid and business name, if exactly one has them.
      const names = meta.names && typeof meta.names === "object" ? meta.names : {};
      const same = (a, b) => String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();
      const byName = names.first && names.biz ? builds.list.filter((b) => !b.slug && same(b.kid, names.first) && same(b.business, names.biz)) : [];
      return byName.length === 1 ? byName[0].code : "";
    };
    for (const [index, siteSlug] of ownedSlugs.entries()) {
      const meta = await readJson("pages/" + siteSlug + ".json") || {};
      const names = meta.names && typeof meta.names === "object" ? meta.names : {};
      sites.push({
        slug: siteSlug,
        kid: String(names.first || "").slice(0, 40),
        business: String(names.biz || (meta.card && meta.card.title) || "").slice(0, 80),
        buildCode: buildFor(siteSlug, meta),
        url: (origin || "") + "/" + siteSlug,
        status: meta.status || "offline",
        kidEditActive: !!(meta.kidEdit && meta.kidEdit.hash),
        kidEditHint: (meta.kidEdit && meta.kidEdit.hint) || "",
        plan: account.plan || "",
        planName: comped(account) ? "Friends & family" : account.planName || (paid(account) ? "Paid plan" : "Free trial"),
        paid: paid(account),
        comp: comped(account),
        paidUntil: account.paidUntil || "",
        paidUntilLabel: account.paidUntil ? niceDate(account.paidUntil) : "",
        grace: inGrace(account),
        graceDays: graceLeftDays(account),
        renewable: renewable(account),
        trialDaysLeft: trialDaysLeft(account),
        trialLeft: null,
        trialDays: trialLengthDays(),
        trialEndsLabel: account.trialEndsAt ? niceDate(account.trialEndsAt) : "",
        trialOver: trialOver(account, used),
        renew: payLinks(origin, account),
        receipts: (account.receipts || []).filter((item) => {
          const named = String(item && item.slug || "").trim().toLowerCase();
          return named ? named === siteSlug : index === 0;
        }).slice(-12).map((item) => ({
          id: item.id, plan: item.planName || item.plan || "", amount: item.amountLabel || "", at: item.at || "", end: item.endLabel || "", url: item.url || "", refunded: !!item.refundedAt, slug: item.slug || ""
        })),
        requests: rows.filter((row) => (row.slug ? row.slug === siteSlug : index === 0)).slice(-20).reverse().map((row) => ({
          service: row.service || "A job",
          when: row.when || "",
          firstName: row.firstName || "Neighbor",
          status: row.status || "new",
          cancelRequested: !!row.cancelRequestedAt
        })),
        reviews: (Array.isArray(meta && meta.reviewsIn) ? meta.reviewsIn : []).slice().reverse().map((r) => ({ id: r.id, name: r.name, stars: r.stars, text: r.text, status: r.status, at: r.at }))
      });
    }
    return withCors(json(200, { ok: true, email: account.email, accountUrl: accountUrl(origin), sites, builds: builds.list }), req.headers && req.headers.origin);
  }

  if (method === "GET" && route === "views") {
    const account = await me();
    if (!account) return withCors(json(401, { ok: false, error: "auth" }), req.headers && req.headers.origin);
    // Only ever the caller's own pages: the slugs come from their account,
    // never from the request, so nobody can read another family's count.
    const slug = String(account.slug || "").trim().toLowerCase();
    const owned = slugsOf(account).slice(0, MAX_PAGES_PER_ACCOUNT);
    const bySlug = {};
    for (const s of owned) bySlug[s] = await viewCounts(s);
    if (!slug) return withCors(json(200, { ok: true, slug: "", total: 0, last7: 0, bySlug }), req.headers && req.headers.origin);
    const counts = bySlug[slug] || await viewCounts(slug);
    return withCors(json(200, { ok: true, slug, total: counts.total, last7: counts.last7, bySlug }), req.headers && req.headers.origin);
  }

  if (method === "POST" && route === "account/review") {
    const account = await me();
    if (!account) return withCors(json(401, { ok: false, error: "auth" }), req.headers && req.headers.origin);
    const slug = String(body.slug || "").trim().toLowerCase(), action = String(body.action || "");
    if (!slug || !slugsOf(account).includes(slug)) return withCors(json(404, { ok: false, error: "missing" }), req.headers && req.headers.origin);
    const meta = await readJson("pages/" + slug + ".json");
    const list = meta && meta.accountId === account.id && Array.isArray(meta.reviewsIn) ? meta.reviewsIn : [];
    const row = list.find((r) => r.id === String(body.id || ""));
    if (!row || !["show", "hide", "delete"].includes(action)) return withCors(json(404, { ok: false, error: "missing", message: "That review is no longer here." }), req.headers && req.headers.origin);
    if (action === "delete") meta.reviewsIn = list.filter((r) => r !== row);
    else row.status = action === "show" ? "shown" : "waiting";
    await writeJson("pages/" + slug + ".json", meta);
    return withCors(json(200, { ok: true, status: action === "delete" ? "deleted" : row.status }), req.headers && req.headers.origin);
  }

  if (method === "POST" && route === "account/kid-edit-link") {
    const account = await me();
    if (!account) return withCors(json(401, { ok: false, error: "auth" }), req.headers && req.headers.origin);
    const slug = String(body.slug || "").trim().toLowerCase();
    if (!slug || !slugsOf(account).includes(slug)) return withCors(json(404, { ok: false, error: "missing" }), req.headers && req.headers.origin);
    const meta = await readJson("pages/" + slug + ".json");
    if (!meta || meta.accountId !== account.id) return withCors(json(404, { ok: false, error: "missing" }), req.headers && req.headers.origin);
    if (meta.status === "down") return withCors(json(403, { ok: false, error: "down", message: "This page was taken down." }), req.headers && req.headers.origin);
    if (await countKey(counterKey("kidlink", account.id), 25)) return withCors(json(429, { ok: false, error: "limit", message: "Too many edit links created today. Try again tomorrow." }), req.headers && req.headers.origin);
    const s = await store();
    if (meta.kidEdit && meta.kidEdit.hash) await s.del("kidedit/" + meta.kidEdit.hash + ".json");
    const token = randomBytes(16).toString("hex");
    const hash = sha(token);
    const createdAt = new Date().toISOString();
    const hint = token.slice(-4);
    await writeJson("kidedit/" + hash + ".json", { accountId: account.id, slug, createdAt });
    meta.kidEdit = { hash, createdAt, hint };
    await writeJson("pages/" + slug + ".json", meta);
    const url = (origin || "") + "/?kid=" + token;
    return withCors(json(200, { ok: true, slug, url, hint, createdAt }), req.headers && req.headers.origin);
  }

  if (method === "POST" && route === "account/kid-edit-revoke") {
    const account = await me();
    if (!account) return withCors(json(401, { ok: false, error: "auth" }), req.headers && req.headers.origin);
    const slug = String(body.slug || "").trim().toLowerCase();
    if (!slug || !slugsOf(account).includes(slug)) return withCors(json(404, { ok: false, error: "missing" }), req.headers && req.headers.origin);
    const meta = await readJson("pages/" + slug + ".json");
    if (!meta || meta.accountId !== account.id) return withCors(json(404, { ok: false, error: "missing" }), req.headers && req.headers.origin);
    const s = await store();
    if (meta.kidEdit && meta.kidEdit.hash) await s.del("kidedit/" + meta.kidEdit.hash + ".json");
    delete meta.kidEdit;
    await writeJson("pages/" + slug + ".json", meta);
    return withCors(json(200, { ok: true, slug, revoked: true }), req.headers && req.headers.origin);
  }

  if (method === "GET" && route === "kid/session") {
    const ses = await kidEditSessionFromRequest(req);
    if (!ses) return withCors(json(401, { ok: false, error: "auth", message: "This edit link is no longer active. Ask your parent for a new link." }), req.headers && req.headers.origin);
    const { account, meta, slug } = ses;
    let draft = null, code = String(meta.draftCode || "").trim().toLowerCase(), updatedAt = "";
    if (/^[a-z0-9]{8}$/.test(code)) {
      const rec = await readJson("drafts/" + code + ".json");
      if (rec && draftOwnedBy(rec, account, code)) {
        draft = rec.draft;
        updatedAt = rec.updatedAt || "";
      } else { code = ""; }
    }
    if (!draft) {
      const rawHtml = (await (await store()).get("pages/" + slug + ".html")) || "";
      draft = reconstructDraftFromPage(rawHtml, meta, slug, origin, "");
    }
    // Strip parent-only contact/payment fields before returning to the kid.
    const safeDraft = draft && typeof draft === "object" ? { ...draft, email: "", phone: "", showPhone: false, venmo: "", siteUrl: (origin || "") + "/" + slug } : null;
    return withCors(json(200, {
      ok: true,
      slug,
      kid: String((meta.names && meta.names.first) || "").slice(0, 40),
      biz: String((meta.names && meta.names.biz) || (meta.card && meta.card.title) || slug).slice(0, 80),
      status: meta.status || "live",
      url: (origin || "") + "/" + slug,
      hasVenmo: !!account.venmo,
      code,
      updatedAt,
      draft: safeDraft,
    }), req.headers && req.headers.origin);
  }

  if (method === "POST" && route === "kid/save") {
    const ses = await kidEditSessionFromRequest(req);
    if (!ses) return withCors(json(401, { ok: false, error: "auth", message: "This edit link is no longer active. Ask your parent for a new link." }), req.headers && req.headers.origin);
    const { account, meta, slug } = ses;
    if (await countKey(counterKey("kidsave", slug, new Date().toISOString().slice(0, 13)), 120)) {
      return withCors(json(429, { ok: false, error: "limit", message: "Too many saves right now. Wait a few minutes and try again." }), req.headers && req.headers.origin);
    }
    if (!body.draft || typeof body.draft !== "object" || Array.isArray(body.draft)) {
      return withCors(json(400, { ok: false, error: "draft" }), req.headers && req.headers.origin);
    }
    // Force parent-controlled fields to server truth — kids can never change
    // Venmo, parent phone/email, showPhone, search indexing, or page status.
    const sanitized = {
      ...body.draft,
      venmo: account.venmo || "",
      email: "",
      phone: meta.phone ? String(meta.phone) : "",
      showPhone: !!meta.showPhone,
      siteUrl: (origin || "") + "/" + slug,
    };
    const packed = clipDraft(sanitized);
    if (!packed) return withCors(json(400, { ok: false, error: "draft" }), req.headers && req.headers.origin);
    if (packed.error) return withCors(json(413, { ok: false, error: "big", message: "Those photos are too large to save right now. Try smaller photos." }), req.headers && req.headers.origin);
    let code = String(meta.draftCode || "").trim().toLowerCase();
    let rec = /^[a-z0-9]{8}$/.test(code) ? await readJson("drafts/" + code + ".json") : null;
    if (!rec || !draftOwnedBy(rec, account, code)) {
      code = draftCode();
      rec = { createdAt: new Date().toISOString(), accountId: account.id, pageSlug: slug };
    }
    const now = new Date().toISOString();
    rec.draft = packed.draft;
    rec.updatedAt = now;
    rec.accountId = account.id;
    rec.pageSlug = slug;
    meta.draftCode = code;
    let pageUpdated = false;
    if (body.updatePage === true && (body.html || (body.cfg && typeof body.cfg === "object" && !Array.isArray(body.cfg)))) {
      if (onBreak(account) || trialOver(account, 0)) {
        return withCors(json(402, { ok: false, error: "break", message: "Ask your parent to renew the plan before updating the live page." }), req.headers && req.headers.origin);
      }
      const kidBase = siteOrigin(origin);
      let htmlIn;
      if (body.cfg && typeof body.cfg === "object" && !Array.isArray(body.cfg)) {
        const safeCfg = sanitizeSiteCfg(body.cfg, { forcedPublish: { slug, book: kidBase + "/api/book", indexable: !!meta.indexable, url: kidBase + "/" + slug, image: kidBase + "/api/card/" + slug + ".png" } });
        safeCfg.email = "";
        safeCfg.phone = meta.phone ? String(meta.phone) : "";
        safeCfg.phoneDigits = meta.showPhone ? safeCfg.phone.replace(/[^\d+]/g, "") : "";
        safeCfg.showPhone = !!meta.showPhone;
        safeCfg.venmo = account.venmo || "";
        safeCfg.publicUrl = kidBase + "/" + slug;
        safeCfg.phone2Digits = "";
        safeCfg.email2 = "";
        htmlIn = renderSiteHtml(safeCfg);
      } else {
        if (!testMode()) return withCors(json(400, { ok: false, error: "cfg-required", message: "Please reload Hustle Builder and try saving again." }), req.headers && req.headers.origin);
        htmlIn = String(body.html || "");
      }
      const shape = pageOk(htmlIn);
      if (shape) return withCors(json(400, { ok: false, error: "page", message: shape }), req.headers && req.headers.origin);
      const words = checkPage(htmlIn);
      if (words) return withCors(json(400, { ok: false, error: "moderation", message: words }), req.headers && req.headers.origin);
      const steep = pricesOverMax(htmlIn);
      if (steep.length) return withCors(json(400, { ok: false, error: "price", message: "A job price is over $999 (" + steep[0] + "). Lower it, then save again." }), req.headers && req.headers.origin);
      const titleMatch = htmlIn.match(/<title>([^<]*)<\/title>/i);
      const cardTitle = clipField(body.cardTitle || (titleMatch && titleMatch[1]) || slug, 60);
      const cardLine = clipField(body.cardLine || "Book a day", 80);
      const accent = /^#[0-9a-fA-F]{6}$/.test(String(body.accent || "")) ? String(body.accent) : ((meta.card && meta.card.accent) || "#CF4335");
      const petIds = new Set(["dog", "cat", "fish", "bird", "small"]);
      const pets = Array.isArray(body.pets) ? [...new Set(body.pets.map((v) => String(v)))].filter((v) => petIds.has(v)).slice(0, 5) : [];
      const pageUrl = (origin || "") + "/" + slug;
      const theme = body.theme === "neighbor" ? "neighbor" : body.theme === "hustle" ? "hustle" : ((meta.card && meta.card.theme) || "");
      const image = pets.length && !theme ? petOgImage(origin, pets) : (origin || "") + "/api/card/" + slug + ".png";
      let stored = decoratePage(htmlIn, { title: cardTitle, description: cardLine, image, url: pageUrl, indexable: !!meta.indexable });
      if (!meta.showPhone) stored = hidePhone(stored, meta.phone || "");
      stored = stripParentContact(stored);
      const kidFirst = String((packed.draft && packed.draft.first) || (meta.names && meta.names.first) || "").trim().slice(0, 40);
      stored = familyVenmo(stored, account.venmo || "", kidFirst);
      await (await store()).put("pages/" + slug + ".html", stored);
      const pageNames = namesFromHtml(stored);
      // Preserve meta.status (paused/review/offline stay as parent/admin set them).
      meta.updatedAt = now;
      meta.bytes = stored.length;
      meta.card = { title: cardTitle, line: cardLine, accent, pets, theme };
      meta.names = { first: pageNames.first, biz: pageNames.biz };
      meta.legacyInbox = pageNames.legacyInbox;
      pageUpdated = true;
    }
    noteBuild(account, code, packed.draft, { at: now, slug });
    await saveAccount(account);
    await writeJson("pages/" + slug + ".json", meta);
    await ownerIndexSince();
    await (await store()).put("draftby/" + account.id + "/" + code, String(Date.now()));
    await writeJson("drafts/" + code + ".json", rec);
    return withCors(json(200, { ok: true, slug, code, updatedAt: now, pageUpdated, status: meta.status || "live", url: (origin || "") + "/" + slug }), req.headers && req.headers.origin);
  }

  if (method === "GET" && route === "kid/jobs") {
    const ses = await kidEditSessionFromRequest(req);
    if (!ses) return withCors(json(401, { ok: false, error: "auth", message: "This edit link is no longer active. Ask your parent to send you a new link." }), req.headers && req.headers.origin);
    const { account, slug } = ses;
    const onlyOne = slugsOf(account).length === 1;
    const rows = (await loadRequests(account.id))
      .filter((row) => row.kind !== "inquiry" && (row.slug ? row.slug === slug : onlyOne));
    const jobs = rows.map((row) => {
      const job = kidJob(row, account);
      job.canAskCancel = ["new", "confirmed"].includes(row.status);
      return job;
    });
    const deviceJobs = (await loadJobs(account.id))
      .filter((j) => j.source === "device" && j.slug === slug);
    return withCors(json(200, { ok: true, slug, jobs, deviceJobs, fresh: jobs.filter((r) => r.status === "new").length }), req.headers && req.headers.origin);
  }

  if ((method === "POST" || method === "DELETE") && route === "kid/jobs") {
    const ses = await kidEditSessionFromRequest(req);
    if (!ses) return withCors(json(401, { ok: false, error: "auth", message: "This edit link is no longer active. Ask your parent to send you a new link." }), req.headers && req.headers.origin);
    const { account, slug } = ses;
    if (method === "POST" && body.action === "ask-cancel") {
      if (await countKey(counterKey("kidcancel", clientIp(req)), 120)) return withCors(json(429, { ok: false, error: "limit" }), req.headers && req.headers.origin);
      const onlyOne = slugsOf(account).length === 1;
      const rows = await loadRequests(account.id);
      const row = rows.find((r) => r.id === body.id && (r.slug ? r.slug === slug : onlyOne));
      if (!row) return withCors(json(404, { ok: false, error: "missing" }), req.headers && req.headers.origin);
      if (!["new", "confirmed"].includes(row.status)) return withCors(json(409, { ok: false, error: "status", message: "This job is already finished or cancelled." }), req.headers && req.headers.origin);
      if (!row.cancelRequestedAt) {
        row.cancelRequestedAt = new Date().toISOString();
        const action = siteOrigin(origin) + "/api/job/" + row.actionToken;
        const lead = (row.kid || "Your kid") + " asked you to cancel " + row.service + " · " + row.when + ". The booking is still active until you decide.";
        await sendMail({ to: account.email, ownerId: account.id, replyTo: supportReply(), forParent: true, origin, subject: "Your kid asked to cancel a job", text: lead + "\n\nReview: " + action, html: "<p>" + mailEscape(lead) + '</p><p><a href="' + mailEscape(action) + '">Review cancellation request</a></p>' });
        await saveRequests(account.id, rows);
      }
      return withCors(json(200, { ok: true, status: row.status, message: "Your parent has been asked. The job stays active until your parent cancels it." }), req.headers && req.headers.origin);
    }
    if (method === "DELETE") {
      const id = String(body.id || "");
      if (!/^[A-Za-z0-9_-]{6,80}$/.test(id)) return withCors(json(400, { ok: false, error: "id" }), req.headers && req.headers.origin);
      const jobs = await loadJobs(account.id, tzOf(account));
      const hit = jobs.find((j) => j.id === id);
      if (!hit) return withCors(json(404, { ok: false, error: "missing" }), req.headers && req.headers.origin);
      if (hit.source === "book") return withCors(json(409, { ok: false, error: "book" }), req.headers && req.headers.origin);
      if (hit.slug !== slug) return withCors(json(403, { ok: false, error: "forbidden" }), req.headers && req.headers.origin);
      await saveJobs(account.id, jobs.filter((j) => j.id !== id), tzOf(account));
      return withCors(json(200, { ok: true }), req.headers && req.headers.origin);
    }
    const job = cleanDeviceJob({ ...body, slug }, [slug]);
    if (!job) return withCors(json(400, { ok: false, error: "job" }), req.headers && req.headers.origin);
    job.slug = slug;
    const jobs = await loadJobs(account.id);
    const prev = jobs.find((j) => j.id === job.id);
    if (prev && prev.source === "book") return withCors(json(409, { ok: false, error: "book" }), req.headers && req.headers.origin);
    if (prev && prev.slug && prev.slug !== slug) return withCors(json(403, { ok: false, error: "forbidden" }), req.headers && req.headers.origin);
    if (prev && prev.createdAt) job.createdAt = prev.createdAt;
    const next = jobs.filter((j) => j.id !== job.id);
    next.push(job);
    await saveJobs(account.id, next);
    return withCors(json(200, { ok: true, id: job.id }), req.headers && req.headers.origin);
  }

  if (method === "POST" && (route === "account/pause" || route === "account/resume")) {
    const account = await me();
    if (!account) return withCors(json(401, { ok: false, error: "auth" }), req.headers && req.headers.origin);
    const slug = String(body.slug || account.slug || "").trim().toLowerCase();
    // Family plan: pause/resume is per page — any page the account owns
    // can be paused or resumed on its own; siblings are untouched.
    if (!slugsOf(account).includes(slug)) return withCors(json(404, { ok: false, error: "missing" }), req.headers && req.headers.origin);
    const meta = await readJson("pages/" + slug + ".json");
    if (!meta || meta.accountId !== account.id) return withCors(json(404, { ok: false, error: "missing" }), req.headers && req.headers.origin);
    if (meta.status === "down") return withCors(json(403, { ok: false, error: "down" }), req.headers && req.headers.origin);
    if (route === "account/pause") {
      if (meta.status === "live") meta.status = "paused";
    } else if (meta.status === "paused") {
      const page = await (await store()).get("pages/" + slug + ".html");
      meta.status = page ? "live" : "offline";
    }
    await writeJson("pages/" + slug + ".json", meta);
    return withCors(json(200, { ok: true, slug, status: meta.status }), req.headers && req.headers.origin);
  }

  if (method === "POST" && route === "account/recover-build") {
    const account = await me();
    if (!account) return withCors(json(401, { ok: false, error: "auth" }), req.headers && req.headers.origin);
    const slug = String(body.slug || "").trim().toLowerCase();
    if (!slug || !slugsOf(account).includes(slug)) return withCors(json(404, { ok: false, error: "missing" }), req.headers && req.headers.origin);
    const meta = await readJson("pages/" + slug + ".json");
    if (!meta || meta.accountId !== account.id) return withCors(json(404, { ok: false, error: "missing" }), req.headers && req.headers.origin);
    if (meta.status === "down") return withCors(json(403, { ok: false, error: "down", message: "This page was taken down and cannot be reopened." }), req.headers && req.headers.origin);
    const builds = await familyBuilds(account);
    const existingCode = String(meta.draftCode || "").trim().toLowerCase();
    if (/^[a-z0-9]{8}$/.test(existingCode)) {
      const existingRec = await readJson("drafts/" + existingCode + ".json");
      if (existingRec && draftOwnedBy(existingRec, account, existingCode)) {
        return withCors(json(200, { ok: true, code: existingCode, slug, recovered: false, updatedAt: existingRec.updatedAt || "" }), req.headers && req.headers.origin);
      }
    }
    const linked = builds.list.find((b) => b && b.slug === slug && /^[a-z0-9]{8}$/.test(String(b.code || "")));
    if (linked) {
      const linkedRec = await readJson("drafts/" + linked.code + ".json");
      if (linkedRec && draftOwnedBy(linkedRec, account, linked.code)) {
        return withCors(json(200, { ok: true, code: linked.code, slug, recovered: false, updatedAt: linkedRec.updatedAt || "" }), req.headers && req.headers.origin);
      }
    }
    if (await countKey(counterKey("recover", account.id), 20)) return withCors(json(429, { ok: false, error: "limit", message: "Too many recovery attempts today. Try again tomorrow." }), req.headers && req.headers.origin);
    const rawHtml = (await (await store()).get("pages/" + slug + ".html")) || "";
    const rebuilt = reconstructDraftFromPage(rawHtml, meta, slug, origin, account.venmo || "");
    let packed = clipDraft(rebuilt);
    if (packed && packed.error) {
      packed = clipDraft({ ...rebuilt, proof: [] });
    }
    if (!packed || packed.error) {
      return withCors(json(500, { ok: false, error: "draft", message: "Could not rebuild an editable copy of this page." }), req.headers && req.headers.origin);
    }
    const code = draftCode();
    const now = new Date().toISOString();
    const rec = {
      createdAt: now,
      updatedAt: now,
      accountId: account.id,
      pageSlug: slug,
      recoveredFromPage: true,
      draft: packed.draft,
    };
    meta.draftCode = code;
    account.draftCode = code;
    noteBuild(account, code, packed.draft, { slug, at: now });
    await saveAccount(account);
    await writeJson("pages/" + slug + ".json", meta);
    await ownerIndexSince();
    await (await store()).put("draftby/" + account.id + "/" + code, String(Date.now()));
    await (await store()).put("draftacct/" + account.id, code);
    await writeJson("drafts/" + code + ".json", rec);
    return withCors(json(200, { ok: true, code, slug, recovered: true, updatedAt: now }), req.headers && req.headers.origin);
  }

  const receiptGet = route.match(/^receipt\/([a-z0-9-]{6,80})$/i);
  if (method === "GET" && receiptGet) {
    const rec = await readJson("receipts/" + receiptGet[1].toLowerCase() + ".json");
    if (!rec) return finishedPage("That receipt is not here.");
    return shell(200, "Receipt", `<h1>Receipt</h1><p>Hustle Builder hosting</p><p>${mailEscape(rec.planName || "Hustle Builder")}</p><p><b>${mailEscape(rec.amountLabel || "")}</b>${rec.at ? " · paid " + mailEscape(niceDate(rec.at)) : ""}</p>${rec.refundedAt ? `<p><b>${rec.refundReason === "dispute" ? "Disputed" : "Refunded"} ${mailEscape(niceDate(rec.refundedAt))}.</b> The plan this payment bought has ended.</p>` : `<p>Through ${mailEscape(rec.endLabel || "")}.</p>`}<p>Receipt ${mailEscape(rec.id || "")}</p><p>One-time payment. This plan does not renew on its own. Full refund if you ask within ${REFUND_DAYS} days. This is not a card statement. Questions: <a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a></p>`);
  }

  if (method === "GET" && route === "test/outbox") {
    if (!testMode()) return withCors(json(404, { ok: false, error: "missing" }), req.headers && req.headers.origin);
    const email = emailOk((req.query && req.query.get && req.query.get("email")) || "");
    if (!email) return withCors(json(400, { ok: false, error: "email" }), req.headers && req.headers.origin);
    const box = (await readJson("outbox/" + sha(email) + ".json")) || [];
    return withCors(json(200, { ok: true, messages: box }), req.headers && req.headers.origin);
  }

  return withCors(json(404, { ok: false, error: "missing" }), req.headers && req.headers.origin);
}

// One account's share of the daily job: prune its old requests and calendar
// jobs, then queue any plan or trial reminder that is due. It runs in its
// own short transaction that locks only this account, so the daily job never
// pauses the rest of the site however many families there are.
async function remindAccount(id, origin, dry, due) {
  const account = await readJson("accounts/" + id + ".json");
  if (!account) return;
  if (!dry) { await loadRequests(id); await loadJobs(id); }
  paidPlan: {
      if (comped(account) || !account.paidUntil) break paidPlan;
      // Reminders go by window (14 to 4 days out, 3 to 1, the last day), not
      // by an exact day count, so one missed cron run cannot skip a reminder.
      const days = daysUntil(account.paidUntil);
      const bucket = reminderBucket(days, true);
      if (bucket === null) break paidPlan;
      const key = bucket + ":" + String(account.paidUntil).slice(0, 10);
      account.sentReminders = account.sentReminders || {};
      if (account.sentReminders[key]) break paidPlan;
      if (!account.renewToken) account.renewToken = rand(16);
      await (await store()).put("renew/" + account.renewToken, account.id);
      const links = payLinks(origin, account);
      const when = daysWords(days);
      const subject = "Your Hustle Builder plan ends " + when;
      const text = "Your " + (account.planName || "plan") + " ends " + when + ", on " + niceDate(account.paidUntil) + ".\n\nRenew from your account. Renewing early adds on to the end date, so you lose no time. Plans never renew on their own.\n\n" + PLANS.season.label + " for the season:\n" + links.season + "\n\n" + PLANS.year.label + " for the year:\n" + links.year + "\n\nAfter the end date the page stays up for 7 days, then it shows a taking-a-break page and bookings pause.";
      due.push({ email: account.email, kind: String(bucket), days });
      if (!dry) {
        await sendMail({
          to: account.email,
          replyTo: supportReply(),
          forParent: true,
          origin,
          subject,
          text,
          html: "<div style=\"font:18px/1.45 system-ui,sans-serif\"><p>Your <b>" + mailEscape(account.planName || "plan") + "</b> ends " + when + ", on " + mailEscape(niceDate(account.paidUntil)) + ".</p><p>Renew from your account. Renewing early adds on to the end date, so you lose no time. Plans never renew on their own.</p><p><a href=\"" + mailEscape(links.season) + "\">Renew, " + PLANS.season.label + " for the season</a><br><a href=\"" + mailEscape(links.year) + "\">Renew, " + PLANS.year.label + " for the year</a></p><p>After the end date the page stays up for 7 days, then it shows a taking-a-break page and bookings pause.</p></div>"
        });
        account.sentReminders[key] = new Date().toISOString();
        await saveAccount(account);
      }
      }
  trial: {
      if (comped(account) || !account.trialEndsAt || paid(account) || inGrace(account)) break trial;
      const used = await trialCount(account.email);
      const days = daysUntil(account.trialEndsAt);
      const bucket = reminderBucket(days, false);
      if (bucket === null) break trial;
      const key = "trial-" + bucket + ":" + String(account.trialEndsAt).slice(0, 10);
      account.sentReminders = account.sentReminders || {};
      if (account.sentReminders[key]) break trial;
      if (!account.renewToken) account.renewToken = rand(16);
      await (await store()).put("renew/" + account.renewToken, account.id);
      const links = payLinks(origin, account);
      const when = daysWords(days);
      const subject = "Your free trial ends " + when;
      const text = "Your free trial ends " + when + ", on " + niceDate(account.trialEndsAt) + ".\n\nThe website and booking requests pause, and new flyer downloads and printing require a plan. Your saved work stays available. Pay to bring it back.\n\n" + PLANS.season.label + " for the season:\n" + links.season + "\n\n" + PLANS.year.label + " for the year:\n" + links.year + "\n";
      due.push({ email: account.email, kind: "trial-" + bucket, days });
      if (!dry) {
        await sendMail({
          to: account.email,
          replyTo: supportReply(),
          forParent: true,
          origin,
          subject,
          text,
          html: "<div style=\"font:18px/1.45 system-ui,sans-serif\"><p>Your free trial ends <b>" + when + "</b>, on " + mailEscape(niceDate(account.trialEndsAt)) + ".</p><p>The website and booking requests pause, and new flyer downloads and printing require a plan. Your saved work stays available. Pick a plan to bring it back.</p><p><a href=\"" + mailEscape(links.season) + "\">Pay " + PLANS.season.label + " for the season</a><br><a href=\"" + mailEscape(links.year) + "\">Pay " + PLANS.year.label + " for the year</a></p></div>"
        });
        account.sentReminders[key] = new Date().toISOString();
        await saveAccount(account);
      }
      }
  coaching: {
      if (process.env.TRIAL_COACHING_EMAILS !== "1") break coaching;
      if (comped(account) || !account.trialStartedAt || !account.trialEndsAt || paid(account) || inGrace(account) || trialOver(account)) break coaching;
      const bucket = coachingBucket(account.trialStartedAt);
      if (!bucket) break coaching;
      const key = "coach-" + bucket + ":" + String(account.trialStartedAt).slice(0, 10);
      account.sentReminders = account.sentReminders || {};
      if (account.sentReminders[key]) break coaching;
      let liveSlug = "", liveBiz = "";
      for (const s of slugsOf(account)) {
        const meta = await readJson("pages/" + s + ".json");
        if (meta && meta.accountId === account.id && meta.status === "live") {
          liveSlug = s;
          liveBiz = String((meta.names && meta.names.biz) || (meta.card && meta.card.title) || meta.business || meta.title || "").trim();
          break;
        }
      }
      if (!liveSlug) break coaching;
      const mail = buildTrialCoachingMail({ bucket, biz: liveBiz, slug: liveSlug, origin, seasonLabel: PLANS.season.label, yearLabel: PLANS.year.label });
      if (!mail) break coaching;
      due.push({ email: account.email, kind: "coach-" + bucket });
      if (!dry) {
        await sendMail({
          to: account.email,
          replyTo: supportReply(),
          forParent: true,
          origin,
          subject: mail.subject,
          text: mail.text,
          html: mail.html
        });
        account.sentReminders[key] = new Date().toISOString();
        await saveAccount(account);
      }
      }
  await nudgeWaitingRequests(account, origin, dry, due);
}

// A neighbor's request that nobody answers is a lost customer, and the most
// common reason is a booking email that went to spam. Once a day, a request
// still "new" after 24 hours gets one reminder to the parent (each request
// at most once, and only within its first week).
export const NUDGE_AFTER_MS = 24 * 3600 * 1000;
async function nudgeWaitingRequests(account, origin, dry, due) {
  const rows = await loadRequests(account.id);
  const now = Date.now();
  const waiting = rows.filter((row) => row && row.status === "new" && !row.nudgedAt && row.actionToken
    && now - Date.parse(row.createdAt || 0) >= NUDGE_AFTER_MS && now - Date.parse(row.createdAt || 0) <= 7 * 864e5);
  if (!waiting.length) return;
  due.push({ email: account.email, kind: "waiting-requests", days: 0, count: waiting.length });
  if (dry) return;
  const base = siteOrigin(origin);
  const lines = waiting.map((row) => "- " + [row.kid, row.service || "A job"].filter(Boolean).join(": ") + (row.when ? ", " + row.when : "") + " (from " + (row.firstName || "a neighbor") + ")\n  " + base + "/api/job/" + row.actionToken);
  const count = waiting.length === 1 ? "A booking request is" : waiting.length + " booking requests are";
  const from = String(process.env.BOOKING_FROM || "").replace(/^.*</, "").replace(/>.*$/, "").trim();
  const spam = from ? " If booking emails are not reaching your inbox, check spam and add " + from + " to your contacts." : "";
  await sendMail({
    to: account.email,
    ownerId: account.id,
    replyTo: supportReply(),
    forParent: true,
    origin,
    subject: count + " waiting for your reply",
    text: count + " still waiting for your reply. Nothing is booked until you answer the neighbor.\n\n" + lines.join("\n") + "\n\nOpen each one to confirm, ask a question, or cancel." + spam,
    html: "<div style=\"font:18px/1.45 system-ui,sans-serif;color:#1d2226\"><p>" + mailEscape(count) + " still waiting for your reply. Nothing is booked until you answer the neighbor.</p><ul>" + waiting.map((row) => "<li><a href=\"" + mailEscape(base + "/api/job/" + row.actionToken) + "\">" + mailEscape([row.kid, row.service || "A job"].filter(Boolean).join(": ")) + "</a>" + mailEscape((row.when ? ", " + row.when : "") + " (from " + (row.firstName || "a neighbor") + ")") + "</li>").join("") + "</ul><p>Open each one to confirm, ask a question, or cancel." + mailEscape(spam) + "</p></div>"
  });
  const at = new Date(now).toISOString();
  for (const row of waiting) row.nudgedAt = at;
  await saveRequests(account.id, rows);
}

// The daily job, resumable. It walks the tracked accounts in id order within
// a time budget and records how far it got; if it runs out of time, the
// hourly mail cron picks it up from there until the day's pass is done.
// Reminders are keyed per account and window, so repeating a step is harmless.
const CRON_STATE = "cronstate/renewals.json";

// What the admin view reports about the machinery behind bookings: email
// waiting or failing in the queue, and whether today's daily job ran.
export async function systemHealth(now = Date.now()) {
  const problems = [];
  const s = await store();
  let waiting = 0, failing = 0, oldest = 0;
  for (const [, raw] of await entries("mailqueue/", ".json")) {
    const m = parseOr(raw, null);
    if (!m) continue;
    waiting += 1;
    if (Number(m.attempts) > 0) failing += 1;
    const at = Number(m.createdAt) || 0;
    if (at && (!oldest || at < oldest)) oldest = at;
  }
  const ageHours = oldest ? Math.floor((now - oldest) / 3600000) : 0;
  if (failing) problems.push(failing + " email" + (failing === 1 ? " has" : "s have") + " failed to send and " + (failing === 1 ? "is" : "are") + " being retried. Check the Resend dashboard and the RESEND_API_KEY and BOOKING_FROM settings.");
  if (ageHours >= 2) problems.push("The oldest email has waited " + ageHours + " hours. The hourly mail job may not be running.");
  if (!process.env.RESEND_API_KEY || !process.env.BOOKING_FROM) { if (process.env.PUBLISH_TEST_MODE !== "1") problems.push("Email is not configured (RESEND_API_KEY or BOOKING_FROM is missing). No family is getting booking emails."); }
  let cron = null;
  try { cron = JSON.parse((await s.get(CRON_STATE)) || "null"); } catch { cron = null; }
  const today = new Date(now).toISOString().slice(0, 10), yesterday = new Date(now - 864e5).toISOString().slice(0, 10);
  // The daily job runs at 14:00 UTC; before then yesterday's run is current.
  const expected = new Date(now).getUTCHours() >= 15 ? today : yesterday;
  if (!cron || cron.day < expected) problems.push("The daily renewal and cleanup job has not run since " + (cron && cron.day ? cron.day : "it was set up") + ". Renewal reminders and data cleanup are paused.");
  else if (cron.day === today && !cron.done && new Date(now).getUTCHours() >= 16) problems.push("Today's daily job started but did not finish.");
  const summary = "Email queue: " + waiting + " waiting" + (failing ? ", " + failing + " retrying" : "") + ". Daily job: " + (cron && cron.day ? "last ran " + cron.day + (cron.done ? "" : " (unfinished)") : "no run recorded") + ".";
  return { problems, summary, waiting, failing, ageHours, cronDay: cron ? cron.day : "" };
}
export async function runRenewals({ origin, dry, budgetMs, resume }) {
  const base = await store();
  const deadline = Date.now() + budgetMs;
  const today = new Date().toISOString().slice(0, 10);
  const due = [], mailIds = [];
  let state = null;
  if (resume) {
    try { state = JSON.parse((await base.get(CRON_STATE)) || "null"); } catch { state = null; }
    if (!state || state.day !== today || state.done) return { due, mailIds, done: true, processed: 0, skipped: true };
  } else state = { day: today, after: "", done: false, swept: false };
  const save = async () => { if (!dry) await base.put(CRON_STATE, JSON.stringify(state)); };
  if (!dry && !state.swept) { await sweepExpired(); state.swept = true; await save(); }
  const ids = (await trackedAccounts()).filter((id) => /^[a-f0-9]{8,32}$/.test(id)).sort();
  let processed = 0, done = true;
  for (const id of ids) {
    if (state.after && id <= state.after) continue;
    if (Date.now() >= deadline) { done = false; break; }
    const { ids: newMailIds } = await withMailBatch(() => transaction(() => remindAccount(id, origin, dry, due), { keys: ["account:" + id] }));
    mailIds.push(...newMailIds);
    processed += 1;
    state.after = id;
    if (processed % 25 === 0) await save();
  }
  state.done = done;
  await save();
  return { due, mailIds, done, processed };
}

function cronAuthed(req) {
  const secret = process.env.CRON_SECRET || process.env.ADMIN_SECRET || "";
  const header = (req.headers && (req.headers.authorization || req.headers.Authorization || req.headers["x-cron-secret"])) || "";
  const token = String(header).replace(/^Bearer\s+/i, "");
  return !!secret && safeEqual(token, secret);
}

async function cronRequest(req, route) {
  if (!cronAuthed(req)) return json(401, { ok: false, error: "auth" });
  const retriesOpen = mailRetriesOpen();
  // Vercel schedules in UTC. Guard the one extra scheduled UTC hour and
  // any late/manual invocation before even a configuration lookup can wake Neon.
  if (route === "cron/mail" && !retriesOpen) {
    return json(200, { ok: true, skipped: "outside_retry_hours" });
  }
  const origin = await publicOrigin(req.origin);
  if (route === "cron/mail") {
    // Finish today's renewal pass first if the daily run ran out of time.
    await runRenewals({ origin, dry: false, budgetMs: 15000, resume: true });
    await flushMail();
    return json(200, { ok: true });
  }
  const dry = !!(req.query && req.query.get && req.query.get("dry") === "1");
  const out = await runRenewals({ origin, dry, budgetMs: 30000, resume: false });
  console.log(JSON.stringify({ cron: "renewals", dry, done: !!out.done, processed: out.processed || 0, notices: Array.isArray(out.due) ? out.due.length : 0 }));
  // This separate daily job is unchanged (14:00 UTC). When that lands at
  // 8 a.m. Central, send its fresh notices only, not old failed mail.
  if (!dry) {
    if (retriesOpen) await flushMail();
    else if (out.mailIds.length) await flushMail(out.mailIds);
  }
  return json(200, { ok: true, dry, due: out.due, done: out.done, processed: out.processed });
}

function takeCancelIcs(row) {
  const invite = row && row.invite;
  if (!invite || !invite.uid || invite.cancelled) return "";
  const id = String(invite.uid).replace(/@hustlebuilder\.org$/, "");
  const sequence = Math.max(Number(invite.sequence || 0), Number(row.publicEvent?.sequence || 0)) + 1;
  invite.sequence = sequence;
  invite.cancelled = true;
  return bookingInviteIcs({
    id, start: invite.start, tz: invite.tz, summary: invite.summary,
    location: invite.location || "", description: invite.description || "",
    attendee: invite.attendee || row.parentEmail, sequence, method: "CANCEL"
  });
}
function calendarRequestId(row) {
  return row.calendarJobId||row.calJob?.id||row.invite?.uid?.replace(/@hustlebuilder\.org$/, "")||row.ics?.match(/UID:([^@\r\n]+)@/)?.[1];
}
async function removeCalendarRequest(accountId,row) {
  const id=calendarRequestId(row);
  if(id)await saveJobs(accountId,(await loadJobs(accountId)).filter(j=>j.id!==id));
  row.calJob=null;
}
// Everything that belongs to one account, found by following what the
// account itself points at — never by reading every stored row. Drafts and
// "ask my parent" links are found through small owner-index pointers written
// when they are saved (draftby/<account>/<code>, askby/<email hash>/<token>).
// Records saved before that index existed are covered by a one-off scan of
// just those two folders, which switches itself off once every such record
// has aged out (90 days after the index began).
const OWNER_INDEX = "meta/owner-index.json";
async function ownerIndexSince() {
  const rec = await readJson(OWNER_INDEX);
  if (rec && Number(rec.since)) return Number(rec.since);
  const since = Date.now();
  await writeJson(OWNER_INDEX, { since });
  return since;
}
async function eraseRelated(account) {
  const s=await store();
  await deleteGearAccount(account);
  for(const row of await loadRequests(account.id))await removeRequestArtifacts(row,account.id);
  await s.del('requests/'+account.id+'.json');
  await s.del('planacct/'+account.id);
  for(const slug of [...slugsOf(account),...(account.formerSlugs||[])]){const m=await readJson('pages/'+slug+'.json');if(m&&m.kidEdit&&m.kidEdit.hash)await s.del('kidedit/'+m.kidEdit.hash+'.json');await s.del('pages/'+slug+'.html');await s.del('pages/'+slug+'.json');await s.del('views/'+slug+'.json');}
  if(account.renewToken)await s.del('renew/'+account.renewToken);
  if(account.jobCode)await s.del('jobcode/'+account.jobCode);
  for(const key of await s.list('bookingids/'+account.id+'/'))await s.del(key);
  for(const item of Array.isArray(account.receipts)?account.receipts:[]){
    if(item&&/^[a-z0-9-]{1,80}$/.test(String(item.id||'')))await s.del('receipts/'+item.id+'.json');
    if(item&&/^pi_[A-Za-z0-9_]+$/.test(String(item.paymentIntent||'')))await s.del('payintents/'+item.paymentIntent+'.json');
  }
  if(/^pi_[A-Za-z0-9_]+$/.test(String(account.consentPaymentIntent||'')))await s.del('payintents/'+account.consentPaymentIntent+'.json');
  for(const slug of slugsOf(account))await s.del('sentmail/live-'+account.id+'-'+slug);
  const emailKey=sha(account.email);
  for(const key of await s.list('draftby/'+account.id+'/')){await s.del('drafts/'+key.split('/').pop()+'.json');await s.del(key);}
  // Kept builds behind pages can outlive their index pointer.
  for(const code of Object.keys(account.builds&&typeof account.builds==='object'?account.builds:{}))if(/^[a-z0-9]{8}$/.test(code)){const rec=await readJson('drafts/'+code+'.json');if(rec&&rec.accountId===account.id)await s.del('drafts/'+code+'.json');}
  for(const key of await s.list('askby/'+emailKey+'/')){await s.del('asks/'+key.split('/').pop()+'.json');await s.del(key);}
  // Mail still waiting to go out to, or about, this family. The queue only
  // ever holds a few minutes of mail, so reading it is cheap.
  const owns=rec=>rec&&typeof rec==='object'&&!Array.isArray(rec)&&(rec.accountId===account.id||rec.ownerId===account.id||rec.email===account.email||rec.parentEmail===account.email||rec.to===account.email);
  for(const key of await s.list('mailqueue/')){if(owns(await readJson(key)))await s.del(key);}
  if(Date.now()-await ownerIndexSince()<DRAFT_MS+864e5){
    for(const prefix of ['drafts/','asks/'])for(const key of await s.list(prefix)){if(owns(await readJson(key)))await s.del(key);}
  }
  const legacy=await readJson('plan-ids.json');
  if(legacy)await writeJson('plan-ids.json',legacy.filter(id=>id!==account.id));
}
// Housekeeping for records that simply expire. On PostgreSQL this is one
// DELETE (see postgres-store.mjs sweep); the loop below is the dev/test file
// store's version of the same rules.
async function sweepExpired() {
  const base=await store();
  const keepFrom=new Date(Date.now()-864e5).toISOString().slice(0,10);
  if(base.sweep)return base.sweep({keepFrom});
  return transaction(async()=>{
    const s=await store();
    // Abuse counters: drop every bucket older than yesterday, plus the
    // pre-bucket key shapes (which carried no date and so were never cleared).
    for(const key of await s.list('counters/')){if(key.slice(9,19)<keepFrom)await s.del(key);}
    for(const legacy of LEGACY_COUNTER_PREFIXES)for(const key of await s.list(legacy))await s.del(key);
    // Admin sessions that simply ran out (nobody came back to trip the check).
    for(const key of await s.list('adminsessions/')){const rec=await readJson(key);if(!rec||Number(rec.exp)<=Date.now())await s.del(key);}
    // Emailed sign-in links last 20 minutes.
    for(const key of await s.list('signinlinks/')){const rec=await readJson(key);if(!rec||!(Number(rec.exp)>Date.now()))await s.del(key);}
    const mailKeep=400*864e5;
    for(const key of await s.list('events/')){
      const rec=await readJson(key);
      if(bookingExpiry(rec,60)<Date.now())await s.del(key);
    }
    for(const key of await s.list('sentmail/')){
      const at=Number(await s.get(key));
      if(Number.isFinite(at)&&at>0&&at+mailKeep<Date.now())await s.del(key);
    }
    for(const prefix of ['cancels/','asks/','drafts/','bookingids/'])for(const key of await s.list(prefix)){
      const rec=await readJson(key);if(!rec)continue;
      if(prefix==='drafts/'&&await draftPinned(key.slice(7,-5),rec))continue;
      const expiry=prefix==='asks/'?Date.parse(rec.expires):prefix==='drafts/'?Date.parse(rec.updatedAt)+DRAFT_MS:prefix==='cancels/'&&rec.retentionVersion!==2?Date.parse(rec.createdAt)+150*864e5:rec.expiresAt||Date.parse(rec.createdAt)+REQUEST_KEEP_MS;
      if(!Number.isFinite(expiry)||expiry<Date.now()){
        await s.del(key);
        if(prefix==='asks/'&&rec.email)await s.del('askby/'+sha(rec.email)+'/'+key.slice(5,-5));
      }
    }
    // Owner index pointers outlive nothing: each holds the time it was written.
    for(const [prefix,keep] of [['draftby/',DRAFT_MS],['askby/',ASK_MS]])for(const key of await s.list(prefix)){
      if(!(Number(await s.get(key))>Date.now()-keep))await s.del(key);
    }
  },{keys:['sweep']});
}
export const LEGACY_COUNTER_PREFIXES=['iplimit/','authem/','authip/','askem/','askip/','draftnew/','reportip/','adminip/'];

async function requestLocks(req) {
  const s=await store(),keys=[];
  const route=String(req.path||'').split('?')[0].replace(/^\/api\//,'').replace(/^\//,'');
  if(/^(GET|HEAD)$/.test(String(req.method).toUpperCase())&&/^(site\/|card\/|qr\/|slug$|plans$|test\/outbox$)/.test(route))return {readOnly:true};
  const body=parseBody(req.body)||{};
  const read=async k=>{const v=await s.get(k);try{return JSON.parse(v);}catch{return null;}};
  const accountIds=new Set();
  const email=emailOk(body.email);
  if(email){keys.push('email:'+sha(email));const id=await s.get('email/'+sha(email));if(id)accountIds.add(id.trim());}
  const auth=String(req.headers?.authorization||req.headers?.Authorization||'').match(BEARER_TOKEN);
  if(auth){const id=await s.get('tokens/'+sha(auth[1]));if(id)accountIds.add(id.trim());}
  const cookieToken=cookieValue(req.headers?.cookie||req.headers?.Cookie,SESSION_COOKIE);
  if(cookieToken){const id=await s.get('tokens/'+sha(cookieToken));if(id)accountIds.add(id.trim());}
  if(/^\/?(api\/)?admin\/(comp|refund)$/.test(String(req.path||'').split('?')[0])&&/^[a-f0-9]{8,32}$/.test(body.id||''))accountIds.add(body.id);
  if(route.startsWith('admin')||String(req.path).startsWith('/admin'))keys.push('quota:admin:'+sha(clientIp(req)));
  // The inquiry URL selects its owner. An unrelated body.slug must never
  // move that write outside the actual family's account lock.
  const slug=String(route.match(/^inquiry\/(.*)$/)?.[1]||body.slug||route.match(/^site\/(.*)$/)?.[1]||'').trim().toLowerCase();
  if(slug&&!checkSlug(slug)){keys.push('slug:'+slug);const page=await read('pages/'+slug+'.json');if(page?.accountId)accountIds.add(page.accountId);}
  if(route==='stripe/webhook'){
    const id=body.data?.object?.metadata?.accountId;
    if(/^[a-f0-9]{16}$/.test(id||''))accountIds.add(id);
    const pi=String(body.data?.object?.payment_intent||'');
    if(/^pi_[A-Za-z0-9_]+$/.test(pi)){keys.push('payintent:'+pi);const ptr=await read('payintents/'+pi+'.json');if(/^[a-f0-9]{8,32}$/.test(String(ptr?.accountId||'')))accountIds.add(ptr.accountId);}
  }
  // Match the case-insensitive private handlers, including callers following
  // a mixed-case path. Otherwise the same capability could skip its account
  // lock on PostgreSQL even though it still reaches a mutation handler.
  const capability=route.match(/^(cancel|booking|job|renew|cal)\/([a-f0-9]+)(?:\/calendar\.ics|\.ics)?$/i);
  if(capability){const [,rawKind,token]=capability,kind=rawKind.toLowerCase();
    if(kind==='cancel'||kind==='booking'){const row=await read('cancels/'+token+'.json');if(row?.accountId)accountIds.add(row.accountId);}
    else {const pointer=await s.get((kind==='job'?'jobact/':kind==='cal'?'caltokens/':'renew/')+(kind==='cal'?sha(token):token));if(pointer)accountIds.add(pointer.split(':')[0]);}
  }
  const link=route.match(/^auth\/link\/([a-f0-9]{48})$/);
  if(link){const rec=await read('signinlinks/'+sha(link[1])+'.json');if(/^[a-f0-9]{8,32}$/.test(String(rec?.accountId||'')))accountIds.add(rec.accountId);}
  const code=String(body.code||req.query?.get?.('code')||'').trim().toLowerCase();
  if(/^[a-z0-9]{8}$/.test(code))keys.push('draft:'+code);
  if(route.startsWith('ask/'))keys.push('ask:'+route.split('/')[1]);
  if((route==='book'&&req.method!=='GET')||route==='ask'||route==='draft'||route.startsWith('auth/'))keys.push('quota:'+route.split('/')[0]+':'+sha(clientIp(req)));
  if(route.startsWith('inquiry/'))keys.push('quota:inquiry:'+sha(clientIp(req)));
  if(/^(job|booking)\//i.test(route))keys.push('quota:thread:'+sha(clientIp(req)));
  if((route==='my-jobs'||route==='my-jobs/cancel-request')&&/^[a-z0-9]{8}$/.test(code)){const id=await s.get('jobcode/'+code);if(id)accountIds.add(id);else{const d=await read('drafts/'+code+'.json');if(d?.accountId)accountIds.add(d.accountId);}}
  if(route==='slug'&&req.method==='POST'){
    for(const id of accountIds){const account=await read('accounts/'+id+'.json');for(const owned of [...slugsOf(account),...(account?.formerSlugs||[])])keys.push('slug:'+owned);}
  }
  if (route.startsWith("draft/") && String(req.method || "GET").toUpperCase() === "GET") keys.push("quota:codemiss:" + sha(clientIp(req)));
  if (route === "my-jobs" || route === "my-jobs/cancel-request") keys.push("quota:codemiss:" + sha(clientIp(req)));
  if (route === "report") keys.push("quota:report:" + sha(clientIp(req)));
  if(route==='my-jobs/cancel-request')keys.push('quota:kidcancel:'+sha(clientIp(req)));
  if(route==='playtest'||(req.method==='DELETE'&&route==='account'))keys.push('playtest:'+PLAYTEST_CODE);
  keys.push(...[...accountIds].map(id=>'account:'+id));
  const readOnly=/^(GET|HEAD)$/.test(String(req.method).toUpperCase())&&(/^(site\/|card\/|qr\/|slug$|plans$|test\/outbox$|book$)/.test(route));
  // Each of these used to take the site-wide exclusive lock (pausing every
  // other write while it ran). Deletion now locks only its own account and
  // pages, the dashboard only reads, and the cron runs per account.
  return {keys,maintenance:false,readOnly};
}

// These exact public reads use configuration or static files only. Don't
// start a PostgreSQL transaction for them: even a no-op wakes idle compute.
// Real family pages, calendar links, lookups and all writes stay on storage.
const STATIC_GET_PATHS = new Set([
  "/api/plans", "/api/site/taylor-demo", "/api/site/privacy",
  "/api/site/security", "/api/site/retention", "/api/site/terms",
  "/api/site/account", "/api/site/login", "/api/site/signin",
  "/favicon.svg", "/favicon.ico", "/apple-touch-icon.png",
  "/api/site/favicon.svg", "/api/site/favicon.ico", "/api/site/apple-touch-icon.png",
  "/robots.txt", "/api/site/robots.txt"
]);

function isStorageFreeRequest(req, method, pathname) {
  if (method === "OPTIONS") return true;
  if (method === "POST" && pathname === "/api/preview") return true;
  if (method !== "GET") return false;
  if (STATIC_GET_PATHS.has(pathname) || STATIC_GET_PATHS.has(pathname.toLowerCase()) || /^\/api\/qr\/[a-z0-9][a-z0-9-]{1,40}\.png$/.test(pathname)) return true;
  if (pathname !== "/api/me" && pathname !== "/api/account") return false;
  // The browser probes /api/me even for a first-time guest. Headers with
  // possible credentials go through the normal locked authorization path.
  const headers = req.headers || {};
  return !SESSION_TOKEN.test(cookieValue(headers.cookie || headers.Cookie, SESSION_COOKIE))
    && !BEARER_TOKEN.test(String(headers.authorization || headers.Authorization || ""));
}

function allowOpaqueBooking(result, req, pathname) {
  if (req.headers?.origin === "null" && pathname === "/api/book") {
    result.headers = {...result.headers, "access-control-allow-origin": "null",
      "access-control-allow-methods": "POST, OPTIONS",
      "access-control-allow-headers": "content-type", vary: "Origin"};
  }
  return result;
}

export async function handleRequest(req) {
  try {
    if(process.env.HB_MAINTENANCE_MODE==='1')return json(503,{ok:false,error:'maintenance'},{'retry-after':'60'});
    const requestOrigin=req.headers?.origin||req.headers?.Origin;
    const hasCookie=!!cookieValue(req.headers?.cookie||req.headers?.Cookie,SESSION_COOKIE)||!!cookieValue(req.headers?.cookie||req.headers?.Cookie,ADMIN_COOKIE);
    // A same-site form on a no-referrer page sends Origin: null. The Lax
    // admin and parent cookies are not attached to a cross-site POST, and
    // Sec-Fetch-Site says whether this navigation stayed on our site.
    const fetchSite = String(req.headers?.["sec-fetch-site"] || req.headers?.["Sec-Fetch-Site"] || "").toLowerCase();
    const strippedOrigin = requestOrigin === "null" && (fetchSite === "same-origin" || fetchSite === "none");
    if(hasCookie&&!['GET','HEAD','OPTIONS'].includes(String(req.method).toUpperCase())&&(fetchSite==='cross-site'||(requestOrigin&&requestOrigin!==await publicOrigin(req.origin)&&!strippedOrigin)))return json(403,{ok:false,error:'origin'});
    if(Buffer.byteLength(String(req.body||''),'utf8')>2_200_000)return json(413,{ok:false,error:'big'});
    const method=String(req.method||'GET').toUpperCase();
    const pathname=String(req.path||'/').split('?')[0];
    const cronRoute=pathname.replace(/^\/api\//,'');
    if(method==='GET'&&(cronRoute==='cron/renewals'||cronRoute==='cron/mail'))return await cronRequest(req,cronRoute);
    if(isStorageFreeRequest(req,method,pathname))return allowOpaqueBooking(await routeRequest(req),req,pathname);
    let batch;
    const stripeCache=new Map();
    for(let attempt=0;attempt<10;attempt++){
      const options=await requestLocks(req);
      try{
        batch=await stripeCtx.run(stripeCache,()=>withMailBatch(()=>transaction(async()=>{
          if(!options.readOnly){
            // Ownership can change while waiting. Acquire its current lock set before mutation.
            const current=await requestLocks(req);
            if(current.keys.some(key=>!options.keys.includes(key))){const error=new Error('Ownership changed');error.code='HB_LOCK_RETRY';throw error;}
          }
          return routeRequest(req);
        },options)));break;
      }catch(error){
        if(isStripeDefer(error)){
          const sr=error.req;
          try{
            const fetchInit={headers:sr.headers,signal:AbortSignal.timeout(8000)};
            if(sr.method!=='GET')fetchInit.method=sr.method;
            if(sr.body!==undefined)fetchInit.body=sr.body;
            const res=await fetch(sr.url,fetchInit);
            const status=typeof res.status==='number'?res.status:(res.ok?200:500);
            const contentType=(res.headers&&typeof res.headers.get==='function'&&res.headers.get('content-type'))||'application/json';
            const text=typeof res.text==='function'?await res.text():JSON.stringify(typeof res.json==='function'?await res.json():{});
            stripeCache.set(sr.key,{status,contentType,text});
          }catch{
            stripeCache.set(sr.key,{networkError:true});
          }
          continue;
        }
        if(error.code!=='HB_LOCK_RETRY')throw error;
      }
    }
    if(!batch)return json(503,{ok:false,error:'busy'},{'retry-after':'5'});
    const {result,ids}=batch;
    if(result.viewEvent){
      const {slug,meta,view}=result.viewEvent;delete result.viewEvent;
      try{const backing=await store();if(backing.incrementView)await noteView(slug,meta,view);else await transaction(()=>noteView(slug,meta,view),{keys:['view:'+slug]});}catch{/* A failed counter must not break a public page. */}
    }
    // Mail is sent only after successful commit. Retryable failures remain durable.
    if(ids.length)await flushMail(ids);
    return allowOpaqueBooking(result,req,pathname);
  }catch(error){
    if(error instanceof URIError)return json(400,{ok:false,error:'path'});
    // Name and code only: never the message (it can quote a query or a host
    // name) and never the full path (several paths are private links).
    try{console.error('[hb] request failed',String(req.method||'').toUpperCase(),String(req.path||'').split('?')[0].replace(/[a-f0-9]{16,}/gi,':token'),error&&error.name||'Error',error&&error.code||'');}catch{}
    return json(503,{ok:false,error:'unavailable',message:'Temporarily busy. Your saved page is safe. Please try again.',},{'retry-after':'5'});
  }
}
