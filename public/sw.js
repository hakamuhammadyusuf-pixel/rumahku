// Hanya menyimpan gambar dan font. Data keuangan selalu diambil langsung dari server.
const C = "rumahku-1";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== C).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || !(u.pathname.startsWith("/3d/") || u.pathname.startsWith("/_next/static/"))) return;
  e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request).then((x) => { if (x.ok) { const y = x.clone(); caches.open(C).then((c) => c.put(e.request, y)); } return x; })));
});
