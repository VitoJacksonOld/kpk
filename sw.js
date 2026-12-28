// КПК Марс: робота без інтернету. Матеріали гри (pack/) кешує сам застосунок.
const VERSION = "6.1861263965";
const ASSETS = {
 "manifest.webmanifest": "e69dae1d",
 "lib/qr.js": "2a391678",
 "media/controller.mp3": "0b2055ad",
 "icons/apple-touch-icon.png": "7eff7094",
 "icons/icon-192.png": "adab120a",
 "icons/icon-512.png": "0cbf588e",
 "fonts/caveat-cyrillic-700-normal.woff2": "5599d81b",
 "fonts/caveat-latin-700-normal.woff2": "e25ad33c",
 "fonts/exo-2-cyrillic-wght-normal.woff2": "46d63ddf",
 "fonts/exo-2-latin-wght-normal.woff2": "e5c082e0",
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
 "img/detector.webp": "ecc5863a",
 "img/frames/bandit-b.webp": "15e239f7",
 "img/frames/bandit-e.webp": "1f1acd16",
 "img/frames/bandit-l.webp": "c7afa750",
 "img/frames/bandit-r.webp": "62e0d4e0",
 "img/frames/bandit-t.webp": "acd5bc70",
 "img/frames/chem-b.webp": "49187ec5",
 "img/frames/chem-e.webp": "e0139e3a",
 "img/frames/chem-l.webp": "04f52338",
 "img/frames/chem-r.webp": "d1e61454",
 "img/frames/chem-t.webp": "5a2b8372",
 "img/frames/duty-b.webp": "38a46274",
 "img/frames/duty-e.webp": "d1a341c3",
 "img/frames/duty-l.webp": "5dbe81d3",
 "img/frames/duty-r.webp": "4902de93",
 "img/frames/duty-t.webp": "039d0b51",
 "img/frames/free-b.webp": "e0a38b05",
 "img/frames/free-e.webp": "51ca3640",
 "img/frames/free-l.webp": "d003f603",
 "img/frames/free-r.webp": "077c438e",
 "img/frames/free-t.webp": "0c43c4cc",
 "img/frames/ghost-b.webp": "9545c2d0",
 "img/frames/ghost-e.webp": "2d014022",
 "img/frames/ghost-l.webp": "97b59752",
 "img/frames/ghost-r.webp": "44122877",
 "img/frames/ghost-t.webp": "ff86e462",
 "img/frames/msop-b.webp": "80434bf7",
 "img/frames/msop-e.webp": "21ed74fb",
 "img/frames/msop-l.webp": "c617026f",
 "img/frames/msop-r.webp": "d87539c4",
 "img/frames/msop-t.webp": "9f843b41",
 "img/frames/will-b.webp": "92c1f86f",
 "img/frames/will-e.webp": "bc881694",
 "img/frames/will-l.webp": "4d9d8f85",
 "img/frames/will-r.webp": "15e3eb3e",
 "img/frames/will-t.webp": "8237ea59",
 "img/items/anabio.webp": "e81e0108",
 "img/items/anti.webp": "364f4ec6",
 "img/items/coin.webp": "70655c7a",
 "img/items/med50.webp": "cc2c37f5",
 "img/items/med75.webp": "a262d60f",
 "img/items/sci.webp": "5616a10d",
 "img/items/vodka.webp": "4edcf760",
 "img/map.webp": "2e0b0ced",
 "img/modules/i-book.webp": "0440d22d",
 "img/modules/i-map.webp": "3b66c558",
 "img/modules/i-med.webp": "f48aa379",
 "img/modules/i-medal.webp": "4d45c708",
 "img/modules/i-meter.webp": "b5519179",
 "img/modules/i-radio.webp": "a683113d",
 "img/modules/i-tags.webp": "bfedf3bc",
 "img/modules/i-wallet.webp": "73bea7e0",
 "img/places/camp.webp": "e7c639e3",
 "img/places/chronicle-16.webp": "3bdab362",
 "img/places/chronicle-4.webp": "15844865",
 "img/places/draw-bandit.webp": "79f6c89c",
 "img/places/draw-chem.webp": "48c2ea03",
 "img/places/draw-free.webp": "f2281d85",
 "img/places/draw-ghost.webp": "089d1939",
 "img/places/posts0.webp": "dda4f19e",
 "img/places/posts1.webp": "06fdd8ee",
 "img/places/posts2.webp": "e7ff4b6e",
 "img/places/posts3.webp": "460e437e",
 "img/places/zone0.webp": "da8f9f61",
 "img/suits/exo-bandit.webp": "d9f5d799",
 "img/suits/exo-duty.webp": "8ff24b7b",
 "img/suits/exo-free.webp": "c273ddff",
 "img/suits/exo-msop.webp": "c2d91cd4",
 "img/suits/exo-will.webp": "0983add9",
 "img/suits/exo.webp": "9521b1b9",
 "img/suits/jack-bandit.webp": "b9206fab",
 "img/suits/jack-chem.webp": "33486bb3",
 "img/suits/jack-duty.webp": "8faf3b80",
 "img/suits/jack-free.webp": "ebe031ff",
 "img/suits/jack-ghost.webp": "6cbd9e1f",
 "img/suits/jack-msop.webp": "77df0da4",
 "img/suits/jack-will.webp": "2a33d8f8",
 "img/suits/jack.webp": "c7932dc7",
 "img/suits/mil-bandit.webp": "3bd57d66",
 "img/suits/mil-chem.webp": "44e0cec0",
 "img/suits/mil-duty.webp": "252ff540",
 "img/suits/mil-free.webp": "b9bd07df",
 "img/suits/mil-ghost.webp": "ab053ced",
 "img/suits/mil-msop.webp": "86de2707",
 "img/suits/mil-will.webp": "667b857a",
 "img/suits/mil.webp": "ac25e6a1",
 "img/suits/sci-bandit.webp": "f6191923",
 "img/suits/sci-duty.webp": "22b7ebc6",
 "img/suits/sci-free.webp": "2c8520d1",
 "img/suits/sci-msop.webp": "96c45e65",
 "img/suits/sci-will.webp": "a77b3c8b",
 "img/suits/sci.webp": "47059e62",
 "img/suits/stalk-bandit.webp": "93cd7336",
 "img/suits/stalk-chem.webp": "8b9bd444",
 "img/suits/stalk-duty.webp": "3ccf840b",
 "img/suits/stalk-free.webp": "47470c4c",
 "img/suits/stalk-ghost.webp": "4ff4c887",
 "img/suits/stalk-msop.webp": "2902bba9",
 "img/suits/stalk-will.webp": "367a8fad",
 "img/suits/stalk.webp": "0f4e6c35"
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
