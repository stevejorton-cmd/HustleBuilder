// Offline shell for the builder. Network first, cache as the fallback.
//
// The builder is opened with many different query strings (/?draft=…,
// /?ask=…, /?account=1, /?hosting=paid). They are all the same ~720 KB file,
// so it is stored once under "/" — never once per link — and private links
// never end up as cache keys. Only good same-origin responses are stored, so
// an error page can never replace the working offline copy.
const CACHE = "hustle-shell-11";
const SHELL = ["/", "/config/season.js", "/manifest.webmanifest", "/assets/barlow.css", "/assets/heads.css", "/assets/print-libs.js", "/assets/gear-studio.css", "/assets/gear-studio.mjs", "/assets/parents.js", "/icons/icon-192.png", "/icons/icon-512.png", "/icons/maskable-192.png", "/icons/maskable-512.png"];

// Only bundled public artwork is cached. Uploaded photos and all API data stay out.
const ARTWORK = [
  "/assets/hustle/both.webp",
  "/assets/hustle/help.webp",
  "/assets/hustle/other.webp",
  "/assets/hustle/prep.webp",
  "/assets/hustle/sit.webp",
  "/assets/hustle/snow.webp",
  "/assets/hustle/tutor.webp",
  "/assets/hustle/wash.webp",
  "/assets/jobs/help-hero.webp",
  "/assets/jobs/help.webp",
  "/assets/jobs/odd-hero.webp",
  "/assets/jobs/odd.webp",
  "/assets/jobs/other-hero.webp",
  "/assets/jobs/other.webp",
  "/assets/jobs/prep.webp",
  "/assets/jobs/sit-hero.webp",
  "/assets/jobs/sit.webp",
  "/assets/jobs/tutor-hero.webp",
  "/assets/jobs/tutor.webp",
  "/assets/jobs/wash-hero.webp",
  "/assets/jobs/wash.webp",
  "/assets/pets/pet-bird.webp",
  "/assets/pets/pet-cat.webp",
  "/assets/pets/pet-dog.webp",
  "/assets/pets/pet-fish.webp",
  "/assets/pets/pet-hero.webp",
  "/assets/pets/pet-hero-bird.webp",
  "/assets/pets/pet-hero-both.webp",
  "/assets/pets/pet-hero-cat.webp",
  "/assets/pets/pet-hero-fish.webp",
  "/assets/pets/pet-hero-small.webp",
  "/assets/pets/pet-og.jpg",
  "/assets/pets/pet-small.webp",
  "/assets/refresh/help.webp",
  "/assets/refresh/other.webp",
  "/assets/refresh/pet.webp",
  "/assets/refresh/prep.webp",
  "/assets/refresh/sit.webp",
  "/assets/refresh/snow.webp",
  "/assets/refresh/tutor.webp",
  "/assets/refresh/wash.webp",
  "/assets/scenes/day-both.jpg",
  "/assets/scenes/day-lawn.jpg",
  "/assets/scenes/day-snow.jpg",
  "/assets/scenes/dusk-both.jpg",
  "/assets/scenes/dusk-lawn.jpg",
  "/assets/scenes/dusk-snow.jpg",
  "/assets/v5/both.jpg",
  "/assets/v5/help.jpg",
  "/assets/v5/lawn.jpg",
  "/assets/v5/odd.jpg",
  "/assets/v5/other.jpg",
  "/assets/v5/pet-bird.jpg",
  "/assets/v5/pet-both.jpg",
  "/assets/v5/pet-cat.jpg",
  "/assets/v5/pet-fish.jpg",
  "/assets/v5/pet-small.jpg",
  "/assets/v5/pet.jpg",
  "/assets/v5/prep.jpg",
  "/assets/v5/sit.jpg",
  "/assets/v5/snow.jpg",
  "/assets/v5/tutor.jpg",
  "/assets/v5/wash.jpg",
  "/assets/og-home.png",
  "/assets/v5/gear/cap-charcoal.webp",
  "/assets/v5/gear/cap-forest.webp",
  "/assets/v5/gear/cap-natural.webp",
  "/assets/v5/gear/cap-navy.webp",
  "/assets/v5/gear/cap-white.webp",
  "/assets/v5/gear/hoodie-charcoal.webp",
  "/assets/v5/gear/hoodie-forest.webp",
  "/assets/v5/gear/hoodie-natural.webp",
  "/assets/v5/gear/hoodie-navy.webp",
  "/assets/v5/gear/hoodie-white.webp",
  "/assets/v5/gear/tee-charcoal.webp",
  "/assets/v5/gear/tee-forest.webp",
  "/assets/v5/gear/tee-natural.webp",
  "/assets/v5/gear/tee-navy.webp",
  "/assets/v5/gear/tee-white.webp"
];
const imagePaths = new Set(ARTWORK);
function usableImage(res) {
  return res.ok && res.type === "basic" && /^image\//.test(res.headers.get("content-type") || "");
}

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then(async (cache) => {
    await cache.addAll(SHELL);
    // Artwork is cached lazily on first fetch below so cold /parents visits
    // do not download ~3 MB of unused images in the background.
  }));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(names.filter((name) => name !== CACHE && name.startsWith("hustle-shell-")).map((name) => caches.delete(name))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET") return;
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;
  const isBuilder = url.pathname === "/" || url.pathname === "/index.html";
  const isParents = url.pathname === "/parents" || url.pathname === "/parents.html";
  const isImage = imagePaths.has(url.pathname);
  if (!isBuilder && !isParents && !isImage && SHELL.indexOf(url.pathname) < 0) return;
  const key = isBuilder ? "/" : isParents ? "/parents" : url.pathname;
  event.respondWith(
    fetch(event.request).then((res) => {
      const good = isImage ? usableImage(res) : res.ok && res.type === "basic";
      if (good) {
        const copy = res.clone();
        event.waitUntil(caches.open(CACHE).then((cache) => cache.put(key, copy)));
        return res;
      }
      return caches.open(CACHE).then((cache) => cache.match(key)).then((hit) => hit || res);
    }).catch(() => caches.open(CACHE).then((cache) => cache.match(key)).then((hit) => hit || Response.error()))
  );
});
