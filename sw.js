// КПК Марс: офлайн-кеш оболонки (сторінка, QR-бібліотеки, іконки). Матеріали гри (pack/) кешуються окремо самим застосунком.
const CACHE = "mars-shell-v2";
const BASE = new URL("./", self.location).pathname;
const SHELL = ["./", "index.html", "manifest.webmanifest", "lib/qr.js", "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith("mars-shell-") && x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const r = e.request; if (r.method !== "GET") return;
  const u = new URL(r.url); if (u.origin !== location.origin) return;
  const rel = u.pathname.startsWith(BASE) ? u.pathname.slice(BASE.length) : null; if (rel === null) return;
  const page = rel === "" || rel === "index.html";
  if (page) {   // сторінка: спершу мережа (щоб оновлення доходили), якщо мережі нема або вона повільна (>4 с) — кеш
    e.respondWith(new Promise(res => {
      let done = false; const fromCache = () => caches.match("index.html").then(m => m || caches.match("./"));
      const t = setTimeout(() => fromCache().then(m => { if (m && !done) { done = true; res(m); } }), 4000);
      fetch(r).then(n => { clearTimeout(t); if (n && n.ok) { const cp = n.clone(); caches.open(CACHE).then(c => c.put("index.html", cp)); } if (!done) { done = true; res(n); } })
        .catch(() => { clearTimeout(t); fromCache().then(m => { if (!done) { done = true; res(m || Response.error()); } }); });
    }));
  } else if (SHELL.includes(rel)) {   // бібліотеки й іконки: спершу кеш
    e.respondWith(caches.match(r).then(m => m || fetch(r).then(n => { if (n.ok) { const cp = n.clone(); caches.open(CACHE).then(c => c.put(r, cp)); } return n; })));
  }
});
