import { handleRequest } from "../host/lib/router.mjs";
import { MAX_BODY_BYTES } from "../host/lib/http.mjs";
import taylorFall from "../host/demo/taylor-fall.html";
import taylorSnow from "../host/demo/taylor-snow.html";
import faviconSvg from "../favicon.svg";
import "../config/season.js";
import { applyHeaders, pageHeaders } from "./headers.mjs";

globalThis.HB_DEMO_HTML = { fall: taylorFall, snow: taylorSnow };
globalThis.HB_FAVICON_SVG = faviconSvg;

const ENV_KEYS = [
  "DATABASE_URL",
  "STRIPE_SECRET_KEY",
  "STRIPE_WEBHOOK_SECRET",
  "RESEND_API_KEY",
  "BOOKING_FROM",
  "ADMIN_SECRET",
  "CRON_SECRET",
  "PUBLIC_ORIGIN",
  "PUBLISH_TEST_MODE",
  "PAYWALL_MODE",
  "REPLY_TO",
  "ALLOWED_ORIGINS",
  "TRIAL_DAYS",
  "HB_MAINTENANCE_MODE",
  "BLOB_READ_WRITE_TOKEN",
  "CRONS_ENABLED"
];

const PRIVATE_PREFIX = /^\/(host|tests|stress|scripts|docs|node_modules|cloudflare)(\/|$)/;
const PRIVATE_FILE = /^\/(package\.json|package-lock\.json|vercel\.json|wrangler\.jsonc|booking-inbox-script-template\.gs\.txt)$/;
const SLUG = /^\/[^/]+$/;
const STATIC_SKIP_SLUG = new Set(["/manifest.webmanifest", "/sw.js"]);

function applyEnv(env) {
  for (const key of ENV_KEYS) {
    if (env[key] != null && env[key] !== "") process.env[key] = String(env[key]);
  }
  if (env.HYPERDRIVE && env.HYPERDRIVE.connectionString) {
    process.env.DATABASE_URL = env.HYPERDRIVE.connectionString;
  }
  // Workers can only write under /tmp, and only for the current request.
  // Production uses DATABASE_URL; this keeps local wrangler from failing on
  // the Node file store when no database is configured.
  if (!process.env.DATABASE_URL) process.env.HB_STORE_DIR = process.env.HB_STORE_DIR || "/tmp/hb-data";
}

function requestHeaders(request) {
  const headers = {};
  for (const [key, value] of request.headers) headers[key] = value;
  const connecting = request.headers.get("cf-connecting-ip");
  if (connecting && !headers["x-forwarded-for"]) headers["x-forwarded-for"] = connecting;
  if (!headers["x-forwarded-proto"]) headers["x-forwarded-proto"] = new URL(request.url).protocol.replace(":", "");
  return headers;
}

async function readBody(request) {
  if (request.method === "GET" || request.method === "HEAD") return "";
  const buf = await request.arrayBuffer();
  if (buf.byteLength > MAX_BODY_BYTES) {
    const error = new Error("Request too large");
    error.status = 413;
    throw error;
  }
  return new TextDecoder().decode(buf);
}

function toResponse(result) {
  const headers = new Headers();
  for (const [key, value] of Object.entries(result.headers || {})) {
    if (value == null || value === "") continue;
    if (Array.isArray(value)) {
      for (const item of value) headers.append(key, String(item));
    } else {
      headers.set(key, String(value));
    }
  }
  const body = result.body == null ? "" : result.body;
  return new Response(body, { status: result.status || 200, headers });
}

function originFor(request, env) {
  if (env.PUBLIC_ORIGIN) return String(env.PUBLIC_ORIGIN).replace(/\/$/, "");
  const url = new URL(request.url);
  return url.origin;
}

function handlerPath(pathname) {
  if (pathname === "/admin" || pathname.startsWith("/admin/")) return pathname;
  if (pathname.startsWith("/api/")) return pathname;
  if (pathname.startsWith("/calendar/subscribe/")) return pathname;
  if (SLUG.test(pathname) && !STATIC_SKIP_SLUG.has(pathname) && pathname !== "/admin") {
    return "/api/site/" + pathname.slice(1);
  }
  return "";
}

function shouldRedirectHome(pathname) {
  return PRIVATE_PREFIX.test(pathname) || PRIVATE_FILE.test(pathname) || pathname.endsWith(".md");
}

async function runHandler(request, env, path) {
  const url = new URL(request.url);
  const result = await handleRequest({
    method: request.method,
    path,
    query: url.searchParams,
    headers: requestHeaders(request),
    body: await readBody(request),
    origin: originFor(request, env)
  });
  return toResponse(result);
}

async function serveAsset(request, env, pathname) {
  if (!env.ASSETS) return null;
  const assetUrl = new URL(request.url);
  if (pathname === "/parents") assetUrl.pathname = "/parents.html";
  const asset = await env.ASSETS.fetch(new Request(assetUrl, request));
  if (asset.status === 404) return null;
  if (pathname === "/" || pathname === "/index.html" || pathname === "/parents" || pathname === "/parents.html") {
    return applyHeaders(asset, pageHeaders(pathname === "/index.html" ? "/" : pathname === "/parents.html" ? "/parents" : pathname));
  }
  return asset;
}

export default {
  async fetch(request, env) {
    applyEnv(env);
    const url = new URL(request.url);
    const pathname = url.pathname || "/";
    try {
      if (shouldRedirectHome(pathname)) {
        return Response.redirect(new URL("/", url), 302);
      }
      const path = handlerPath(pathname);
      if (path) return await runHandler(request, env, path);
      const asset = await serveAsset(request, env, pathname);
      if (asset) return asset;
      return new Response("Not found", { status: 404, headers: { "cache-control": "no-store" } });
    } catch (error) {
      const status = error && error.status === 413 ? 413 : 503;
      try { console.error("[hb] worker failed", error && error.name || "Error", error && (error.status || error.code) || ""); } catch {}
      return new Response(JSON.stringify({ ok: false, error: status === 413 ? "big" : "unavailable" }), {
        status,
        headers: { "content-type": "application/json", "cache-control": "no-store" }
      });
    }
  },

  async scheduled(controller, env) {
    applyEnv(env);
    // Preview Workers share production data while Vercel is still live.
    // Cron triggers can stay configured; set CRONS_ENABLED=0 on the preview
    // so it cannot double-send mail or renewal notices.
    if (String(env.CRONS_ENABLED || "1") === "0") {
      console.log(JSON.stringify({ cron: controller.cron || "", skipped: "disabled" }));
      return;
    }
    const secret = env.CRON_SECRET || env.ADMIN_SECRET || "";
    const path = controller.cron === "0 14 * * *" ? "/api/cron/renewals" : "/api/cron/mail";
    const origin = env.PUBLIC_ORIGIN || "https://hustlebuilder.org";
    const result = await handleRequest({
      method: "GET",
      path,
      query: new URLSearchParams(),
      headers: { authorization: "Bearer " + secret },
      body: "",
      origin
    });
    if (result.status >= 400) {
      console.error("[hb] cron failed", path, result.status);
    }
  }
};
