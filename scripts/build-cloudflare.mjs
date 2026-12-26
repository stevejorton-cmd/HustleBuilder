import { cp, mkdir, rm, writeFile, copyFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(root, "cloudflare", "public");

const files = [
  "index.html",
  "parents.html",
  "favicon.ico",
  "favicon.svg",
  "apple-touch-icon.png",
  "manifest.webmanifest",
  "sw.js"
];

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
for (const file of files) await copyFile(path.join(root, file), path.join(out, file));
await cp(path.join(root, "assets"), path.join(out, "assets"), { recursive: true });
await cp(path.join(root, "icons"), path.join(out, "icons"), { recursive: true });
await mkdir(path.join(out, "config"), { recursive: true });
await copyFile(path.join(root, "config", "season.js"), path.join(out, "config", "season.js"));
await writeFile(path.join(out, "_headers"), `/
  X-Frame-Options: DENY
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()
  Cross-Origin-Opener-Policy: same-origin
  Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data: blob:; connect-src 'self'; form-action 'self'; base-uri 'self'; frame-ancestors 'none'; object-src 'none'
  X-Robots-Tag: noai, noimageai
  Cache-Control: no-cache

/index.html
  X-Frame-Options: DENY
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()
  Cross-Origin-Opener-Policy: same-origin
  Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data: blob:; connect-src 'self'; form-action 'self'; base-uri 'self'; frame-ancestors 'none'; object-src 'none'
  X-Robots-Tag: noai, noimageai
  Cache-Control: no-cache

/parents
  X-Frame-Options: DENY
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()
  Cross-Origin-Opener-Policy: same-origin
  Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data: blob:; connect-src 'self'; form-action 'self'; base-uri 'self'; frame-ancestors 'none'; object-src 'none'
  X-Robots-Tag: noai, noimageai
  Cache-Control: no-cache

/parents.html
  X-Frame-Options: DENY
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()
  Cross-Origin-Opener-Policy: same-origin
  Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data: blob:; connect-src 'self'; form-action 'self'; base-uri 'self'; frame-ancestors 'none'; object-src 'none'
  X-Robots-Tag: noai, noimageai
  Cache-Control: no-cache

/assets/*
  X-Robots-Tag: noai, noimageai
  Cache-Control: public, max-age=604800, stale-while-revalidate=86400

/assets/v5/*
  X-Robots-Tag: noai, noimageai
  Cache-Control: public, max-age=2592000, stale-while-revalidate=86400

/sw.js
  Cache-Control: no-cache
`);
console.log("Wrote Cloudflare static assets to cloudflare/public");
