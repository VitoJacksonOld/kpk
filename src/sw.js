// КПК Марс: робота без інтернету. Матеріали гри (pack/) і відео тем кешує сам застосунок.
const VERSION = "{{version}}";
const ASSETS = "{{assets}}"; // файл → відбиток вмісту
const SHELL = "mars-shell-" + VERSION,
  STORE = "mars-assets",
  NEXT = "mars-next";
const PAGE = ["index.html", `app.js?v=${VERSION}`, `app.css?v=${VERSION}`];
// без цього КПК не працює, тому качається одразу; решта картинок — слідом
const MUST = Object.keys(ASSETS).filter(f => /^(lib|icons|fonts|manifest)|^img\/(map|detector|items|suits)/.test(f));
const BASE = new URL("./", self.location).pathname;
const key = f => `${f}?h=${ASSETS[f]}`;
const fresh = f => new Request(f, { cache: "reload" });
// завислий запит не дає новій версії замінити стару, тому кожен має межу часу
const get = (r, sec) => fetch(r, { signal: AbortSignal.timeout(sec * 1000) });

async function load(list) {
  const store = await caches.open(STORE);
  await Promise.all(
    list.map(async f => {
      if (await store.match(key(f))) return;
      const r = await get(fresh(f), 30);
      if (!r.ok) throw new Error(f);
      await store.put(key(f), r);
    }),
  );
}
// докачати все, чого бракує; безпечно викликати скільки завгодно разів
async function fill() {
  await load(Object.keys(ASSETS)).catch(() => {});
  const store = await caches.open(STORE),
    keep = new Set(Object.keys(ASSETS).map(f => new URL(key(f), self.location).href));
  for (const r of await store.keys()) if (!keep.has(r.url)) await store.delete(r); // картинки старих версій
}

self.addEventListener("install", e =>
  e.waitUntil(
    (async () => {
      const shell = await caches.open(SHELL);
      await shell.addAll(PAGE.map(fresh));
      await load(MUST);
      await self.skipWaiting();
    })(),
  ),
);

// тут лише швидке прибирання: поки триває activate, браузер тримає всі запити сторінки. Картинки докачує fill() уже після
self.addEventListener("activate", e =>
  e.waitUntil(
    (async () => {
      for (const k of await caches.keys()) if ((k.startsWith("mars-shell-") && k !== SHELL) || k === NEXT) await caches.delete(k);
      await self.clients.claim();
      fill(); // навмисно без await
    })(),
  ),
);

// Сторінка: спершу мережа, щоб оновлення доходили одразу. Нову сторінку віддаємо, лише коли є і її код:
// інакше при слабкому зв'язку нова сторінка лишилась би без коду. Нема мережі або довше 4 с — версія з кешу.
async function page(request) {
  const n = await get(request, 15);
  if (!n.ok) throw new Error(String(n.status));
  const v = ((await n.clone().text()).match(/app\.js\?v=([\d.]+)/) || [])[1];
  if (v && v !== VERSION) await (await caches.open(NEXT)).addAll([`app.js?v=${v}`, `app.css?v=${v}`]);
  return n;
}
async function pageOrCache(net) {
  const quick = await Promise.race([net.catch(() => null), new Promise(r => setTimeout(r, 4000, null))]);
  return quick || (await (await caches.open(SHELL)).match("index.html")) || net.catch(() => Response.error());
}
async function asset(f, request) {
  const store = await caches.open(STORE),
    hit = await store.match(key(f));
  if (hit) return hit;
  const n = await fetch(request);
  if (n.ok) store.put(key(f), n.clone());
  return n;
}

self.addEventListener("fetch", e => {
  const r = e.request,
    u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== location.origin || !u.pathname.startsWith(BASE)) return;
  const f = u.pathname.slice(BASE.length);
  if (f === "" || f === "index.html") {
    const net = page(r);
    e.waitUntil(net.catch(() => {}));
    net.then(fill, () => {}); // є інтернет — докачати картинки, яких бракує
    e.respondWith(pageOrCache(net));
  } else if (f === "app.js" || f === "app.css") e.respondWith(caches.match(r).then(m => m || fetch(r)));
  else if (ASSETS[f]) e.respondWith(asset(f, r));
});
