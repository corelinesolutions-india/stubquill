const CACHE_NAME = "stubquill-v2-20261227";
const PRECACHE = [
  "/",
  "/invoice-generator",
  "/invoice-template",
  "/vat-invoice-uk",
  "/gst-invoice-canada",
  "/tax-invoice-australia",
  "/quote-generator",
  "/estimate-template",
  "/freelance-invoice",
  "/proforma-invoice",
  "/about",
  "/privacy",
  "/assets/styles.css",
  "/js/calc.js",
  "/js/pdf.js",
  "/js/state.js",
  "/js/app.js",
  "/fonts/sora-latin-400-normal.woff2",
  "/fonts/sora-latin-700-normal.woff2",
  "/fonts/albert-sans-latin-400-normal.woff2",
  "/fonts/albert-sans-latin-500-normal.woff2",
  "/fonts/albert-sans-latin-700-normal.woff2",
  "/favicon.svg",
  "/manifest.webmanifest"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/_vercel/")) return;

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((res) => {
        if (res && res.status === 200 && res.type === "basic") {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return res;
      });
    })
  );
});
