/* GEORJOTRAD : l'appli s'ouvre même sans réseau.
   Réseau d'abord (jamais une vieille version quand on est en ligne), copie gardée pour le hors-ligne.
   GitHub (portefeuille) n'est jamais mis en cache : il passe toujours par le réseau. */
const CACHE = "georjotrad-v1";
const COQUILLE = ["./", "index.html", "assets/style.css", "assets/app.js", "assets/icon.svg", "assets/icon-192.png", "manifest.webmanifest"];
const AUTRES = ["fonts.googleapis.com", "fonts.gstatic.com", "cdn.jsdelivr.net"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(COQUILLE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET") return;
  const ici = url.origin === location.origin;
  if (!ici && !AUTRES.includes(url.hostname)) return;   // GitHub et le reste : réseau seulement
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const rep = await fetch(req);
      if (rep.ok || rep.type === "opaque") cache.put(ici ? url.pathname + (url.pathname.endsWith(".js") || url.pathname.endsWith(".css") ? "" : url.search) : req, rep.clone());
      return rep;
    } catch (err) {
      const copie = (await cache.match(req)) || (ici && await cache.match(url.pathname))
        || (req.mode === "navigate" && await cache.match("index.html"));
      if (copie) return copie;
      throw err;
    }
  })());
});
