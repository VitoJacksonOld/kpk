// ---------- мапа полігону ----------
// Аркуш 1000 × 1500 одиниць. Квадрат сітки — 50 м. Точки баз, торговців, укриттів, зон і завдань з'являться на мапі, щойно матимуть x та y.
const MAP_IMG = "img/map.webp";
const MG = { x: 60.5, y: 6, s: 32.71, c: 28, r: 44 },
  M_PER = 50 / MG.s; // початок сітки, крок, стовпці, рядки; метрів в одиниці
const mCol = i => "АБВГҐДЕЄЖЗИІЇЙКЛМНОПРСТУФХЦЧ"[i] || "";
const cellOf = (x, y) => {
  const c = Math.floor((x - MG.x) / MG.s),
    r = Math.floor((y - MG.y) / MG.s);
  return c < 0 || r < 0 || c >= MG.c || r >= MG.r ? "" : mCol(c) + String(r + 1).padStart(2, "0");
};
const MAP = {
  bases: [
    { f: "Вільні", n: "Маяк — база Вільних" },
    { f: "Долг", n: "База Долгу" },
    { f: "Воля", n: "База Волі" },
    { f: "МСОП", n: "База МСОП" },
    { f: "Бандити", n: "База Бандитів" },
  ],
  traders: [
    { id: "T1", n: "Торговець" },
    { id: "T2", n: "Торговець" },
  ],
  shelters: [{ n: "Укриття — підвал школи" }, { n: "Укриття — бункер" }, { n: "Укриття — насосна" }],
  zones: [],
  qpts: {},
};
// ---- положення гравця: лише якщо воно відоме. Без GPS (РЕБ, глушилка, немає сигналу) мапа й мітки працюють, а позначки «Ти» немає.
// Прив'язка GPS до мапи: MAP.geo = { a: [широта, довгота, x, y], b: [широта, довгота, x, y] } — дві контрольні точки полігону (поки не задано).
const gps = { ok: false, x: 0, y: 0, acc: 0, t: 0, err: "" };
let gpsId = null;
function gpsProject(la, lo) {
  const g = MAP.geo;
  if (!g) return null;
  const [la1, lo1, x1, y1] = g.a,
    [la2, lo2, x2, y2] = g.b;
  if (la1 === la2 || lo1 === lo2) return null;
  return [x1 + ((lo - lo1) * (x2 - x1)) / (lo2 - lo1), y1 + ((la - la1) * (y2 - y1)) / (la2 - la1)];
}
function gpsOn() {
  if (gpsId !== null || !navigator.geolocation) {
    if (!navigator.geolocation) gps.err = "GPS недоступний";
    return;
  }
  try {
    gpsId = navigator.geolocation.watchPosition(
      p => {
        const c = p.coords,
          q = gpsProject(c.latitude, c.longitude);
        if (c.accuracy > 60) {
          gps.ok = false;
          gps.err = "слабкий сигнал GPS (±" + Math.round(c.accuracy) + " м)";
        } else if (!q) {
          gps.ok = false;
          gps.err = "мапу ще не прив'язано до GPS";
        } else {
          gps.ok = true;
          gps.x = q[0];
          gps.y = q[1];
          gps.acc = c.accuracy;
          gps.t = Date.now();
          gps.err = "";
        }
        if (mapOn()) drawMap(true);
      },
      e => {
        gps.ok = false;
        gps.err = e.code === 1 ? "доступ до GPS заборонено" : "GPS не відповідає";
        if (mapOn()) drawMap(true);
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 },
    );
  } catch {
    gps.err = "GPS недоступний";
  }
}
function gpsOff() {
  if (gpsId !== null) {
    try {
      navigator.geolocation.clearWatch(gpsId);
    } catch {}
    gpsId = null;
  }
}
const mePos = () => {
  if (gps.ok && Date.now() - gps.t < 20000) return [gps.x, gps.y];
  return null;
};
const MK = {
  stash: ["Сховок", "#8f86ff"],
  danger: ["Небезпека", "#e0412f"],
  enemy: ["Ворог", "#ff7a3a"],
  point: ["Точка", "#4fd0c0"],
  anom: ["Аномалія", "#59b8ff"],
  rad: ["Радіація", "#e3cf3f"],
  mut: ["Мутант", "#86c65e"],
}; // нові види лише в кінець: у QR міток іде номер
function mkIcon(m, k) {
  const [x, y] = [m.x, m.y],
    c = (MK[m.t] || MK.point)[1],
    r = 14 * k;
  if (m.ord && m.t === "point")
    return `<circle cx="${x}" cy="${y}" r="${16 * k}" fill="#16130f" stroke="#fff" stroke-width="${2.4 * k}"/><path d="M${x - 5 * k} ${y + 9 * k}V${y - 9 * k}" stroke="#fff" stroke-width="${2.2 * k}" stroke-linecap="round"/><path d="M${x - 5 * k} ${y - 8.5 * k}L${x + 8 * k} ${y - 4 * k}L${x - 5 * k} ${y + 0.5 * k}Z" fill="#fff"/>`;
  if (m.t === "stash")
    return `<circle cx="${x}" cy="${y}" r="${r}" fill="#1a1530" stroke="${c}" stroke-width="${2.4 * k}"/><path d="M${x} ${y - 9 * k}L${x - 4 * k} ${y - 2 * k}H${x + 4 * k}ZM${x - 4.5 * k} ${y - k}L${x - 8.5 * k} ${y + 6 * k}H${x - 0.5 * k}ZM${x + 4.5 * k} ${y - k}L${x + 0.5 * k} ${y + 6 * k}H${x + 8.5 * k}Z" fill="${c}"/>`;
  if (m.t === "danger")
    return `<path d="M${x} ${y - r}L${x + r} ${y + r * 0.8}H${x - r}Z" fill="#2a0f0c" stroke="${c}" stroke-width="${2.4 * k}" stroke-linejoin="round"/><path d="M${x} ${y - 5 * k}V${y + 3 * k}" stroke="${c}" stroke-width="${2.6 * k}"/><circle cx="${x}" cy="${y + 8 * k}" r="${1.6 * k}" fill="${c}"/>`;
  if (m.t === "enemy")
    return `<circle cx="${x}" cy="${y}" r="${r}" fill="#2a1408" stroke="${c}" stroke-width="${2.4 * k}"/><path d="M${x - 6 * k} ${y - 6 * k}L${x + 6 * k} ${y + 6 * k}M${x + 6 * k} ${y - 6 * k}L${x - 6 * k} ${y + 6 * k}" stroke="${c}" stroke-width="${2.6 * k}"/>`;
  const ring = f => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" stroke="${c}" stroke-width="${2.4 * k}"/>`,
    at = b => `<g transform="translate(${x} ${y}) scale(${k})" fill="${c}">${b}</g>`;
  if (m.t === "anom") return ring("#0c1d2c") + at('<path d="M2-9.500L-6 1.500h4.600L-3 9.500 6-2H1.200z"/>');
  if (m.t === "rad")
    return (
      ring("#262208") +
      at(
        [0, 120, 240]
          .map(
            a =>
              `<path transform="rotate(${a})" d="M-1.600-2.800L-4.700-8.100A9.400 9.400 0 0 1 4.700-8.100L1.600-2.800A3.200 3.200 0 0 0-1.600-2.800z"/>`,
          )
          .join("") + '<circle r="1.900"/>',
      )
    );
  if (m.t === "mut")
    return (
      ring("#13210c") +
      at(
        '<path d="M-6-8.500C-3.500-4.500-4.500 2-7 6.500-1.800 3-1.500-4-6-8.500zM.8-9.500C3 -4.500 2 3-1.200 8.500 4.500 4 5-4.500.8-9.500zM6.500-7C8-3 7 2 4.300 6 8.800 3 9.500-3 6.500-7z"/>',
      )
    );
  return `<circle cx="${x}" cy="${y}" r="${r}" fill="#0b2420" stroke="${c}" stroke-width="${2.4 * k}"/><circle cx="${x}" cy="${y}" r="${4.5 * k}" fill="${c}"/>`;
}
function markAdd(x, y, t) {
  const m = { id: Date.now().toString(36), t: t || "stash", x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, n: "" };
  (S.marks = S.marks || []).push(m);
  save();
  drawMap(true);
  return m;
}
