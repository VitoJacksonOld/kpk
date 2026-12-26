// КПК Марс: робота без інтернету. Матеріали гри (pack/) і відео тем кешує сам застосунок.
const VERSION = "1.80";
const ASSETS = {
 "manifest.webmanifest": "7e7a3eb6",
 "lib/qr.js": "2a391678",
 "media/controller.mp3": "0b2055ad",
 "icons/apple-touch-icon.png": "7eff7094",
 "icons/icon-192.png": "adab120a",
 "icons/icon-512.png": "0cbf588e",
 "fonts/oswald-cyrillic-400.woff2": "fbbb79c2",
 "fonts/oswald-cyrillic-500.woff2": "539609e6",
 "fonts/oswald-cyrillic-600.woff2": "5e1a276a",
 "fonts/oswald-cyrillic-ext-400.woff2": "40a3cbcb",
 "fonts/oswald-cyrillic-ext-500.woff2": "9731650f",
 "fonts/oswald-cyrillic-ext-600.woff2": "2ec12bc1",
 "fonts/oswald-latin-400.woff2": "6bd3f8ca",
 "fonts/oswald-latin-500.woff2": "48ea6fdd",
 "fonts/oswald-latin-600.woff2": "4b39b55b",
 "fonts/roboto-condensed-cyrillic-400.woff2": "35a70e81",
 "fonts/roboto-condensed-cyrillic-500.woff2": "8f028216",
 "fonts/roboto-condensed-cyrillic-700.woff2": "5e5b65fe",
 "fonts/roboto-condensed-cyrillic-ext-400.woff2": "5d6d3ee8",
 "fonts/roboto-condensed-cyrillic-ext-500.woff2": "22952fc8",
 "fonts/roboto-condensed-cyrillic-ext-700.woff2": "31192ff8",
 "fonts/roboto-condensed-latin-400.woff2": "519aa48a",
 "fonts/roboto-condensed-latin-500.woff2": "2081b775",
 "fonts/roboto-condensed-latin-700.woff2": "c6d99b4b",
 "img/avatars/a1.webp": "fa1adc7e",
 "img/avatars/a10.webp": "1a683b5c",
 "img/avatars/a2.webp": "18a0dcf9",
 "img/avatars/a3.webp": "dfd345c6",
 "img/avatars/a4.webp": "d6febba7",
 "img/avatars/a5.webp": "90c6cdb5",
 "img/avatars/a6.webp": "b75ef284",
 "img/avatars/a7.webp": "21bcf7d9",
 "img/avatars/a8.webp": "e1650d8e",
 "img/avatars/a9.webp": "67982082",
 "img/detector.jpg": "155e28d6",
 "img/items/anabio.webp": "e81e0108",
 "img/items/anti.webp": "364f4ec6",
 "img/items/coin.webp": "70655c7a",
 "img/items/med50.webp": "cc2c37f5",
 "img/items/med75.webp": "a262d60f",
 "img/items/sci.webp": "5616a10d",
 "img/items/vodka.webp": "4edcf760",
 "img/map.webp": "2e0b0ced",
 "img/suits/exo.webp": "9521b1b9",
 "img/suits/jack.webp": "c7932dc7",
 "img/suits/mil.webp": "ac25e6a1",
 "img/suits/sci.webp": "47059e62",
 "img/suits/stalk.webp": "0f4e6c35",
 "img/themes/azs/bot.webp": "5279e4c2",
 "img/themes/azs/hero.webp": "c44dbfeb",
 "img/themes/azs/mhero.webp": "485d783c",
 "img/themes/azs/ra.webp": "c5c9109d",
 "img/themes/azs/rd.webp": "aa7ae079",
 "img/themes/azs/rj.webp": "d7a5eabc",
 "img/themes/azs/rp.webp": "d3cc4cfc",
 "img/themes/azs/rr.webp": "ac0e594a",
 "img/themes/azs/rs.webp": "cf8047df",
 "img/themes/azs/rt.webp": "d6a5ace7",
 "img/themes/chem-emblem.webp": "dda946df",
 "img/themes/chem.webp": "202486ce",
 "img/themes/dolg.webp": "1673dffa",
 "img/themes/duga/hero.webp": "f65917e5",
 "img/themes/duga/mhero.webp": "da633bc7",
 "img/themes/duga/ra.webp": "6ac23fad",
 "img/themes/duga/rd.webp": "5a15fdd0",
 "img/themes/duga/rj.webp": "ac9eaffa",
 "img/themes/duga/rp.webp": "822da13a",
 "img/themes/duga/rr.webp": "077db2bf",
 "img/themes/duga/rs.webp": "f1b366cc",
 "img/themes/duga/rt.webp": "4b7ea814",
 "img/themes/ghost-emblem.webp": "35b89ca0",
 "img/themes/ghost.webp": "2e125cf3",
 "img/themes/les/bot.webp": "a0e30503",
 "img/themes/les/hero.webp": "5187a3cd",
 "img/themes/les/mhero.webp": "34c097df",
 "img/themes/les/ra.webp": "74dee79e",
 "img/themes/les/rd.webp": "7dd1d67b",
 "img/themes/les/rj.webp": "2a37a089",
 "img/themes/les/rp.webp": "5a0a71e2",
 "img/themes/les/rr.webp": "99deba4d",
 "img/themes/les/rs.webp": "6bd36639",
 "img/themes/les/rt.webp": "7b3b168c",
 "img/themes/orb/bot.webp": "84b39888",
 "img/themes/orb/hero.webp": "da214afb",
 "img/themes/orb/mhero.webp": "aef4564f",
 "img/themes/orb/ra.webp": "df0e4554",
 "img/themes/orb/rd.webp": "a7debc9c",
 "img/themes/orb/rj.webp": "a08c267d",
 "img/themes/orb/rp.webp": "c4984ed6",
 "img/themes/orb/rr.webp": "556ea8e1",
 "img/themes/orb/rs.webp": "cea5c2e0",
 "img/themes/orb/rt.webp": "7cec0e25",
 "img/themes/prip/bot.webp": "a5307829",
 "img/themes/prip/hero.webp": "ebb7cbf8",
 "img/themes/prip/mhero.webp": "c7d462fe",
 "img/themes/prip/ra.webp": "d5c17943",
 "img/themes/prip/rd.webp": "0c530015",
 "img/themes/prip/rj.webp": "a1d1e4bf",
 "img/themes/prip/rp.webp": "98ed88b9",
 "img/themes/prip/rr.webp": "9c19c86b",
 "img/themes/prip/rs.webp": "4db6e273",
 "img/themes/prip/rt.webp": "a9d75fc3",
 "img/themes/vilni/bot.webp": "594a25c8",
 "img/themes/vilni/hero.webp": "fd27a642",
 "img/themes/vilni/mhero.webp": "42a002d0",
 "img/themes/vilni/ra.webp": "6108c1d3",
 "img/themes/vilni/rd.webp": "c9630142",
 "img/themes/vilni/rj.webp": "27f27024",
 "img/themes/vilni/rp.webp": "adc1cf5f",
 "img/themes/vilni/rr.webp": "7381250b",
 "img/themes/vilni/rs.webp": "028bffde",
 "img/themes/vilni/rt.webp": "aee499f0",
 "img/themes/volya.webp": "06a75240"
}; // файл → відбиток вмісту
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
