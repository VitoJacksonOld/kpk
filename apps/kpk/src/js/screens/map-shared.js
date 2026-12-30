// ---------- спільна мапа: організатор малює будинки й мітки, публікує підписану версію, КПК гравців завантажують її й зберігають ----------
// S.map — опублікована (в усіх), S.mapD — чернетка організатора. b: будинки (центр, розмір, кут), k: мітки для всіх.
let mEd = false,
  mDrag = false,
  mapFt = 0,
  mPick = null, // лідер ставить мітки завдання: [[вид, x, y], …]
  mRul = null,
  mapGo = () => {};
const mapAll = () => (S.map && S.map.v >= MAP_BASE.v ? S.map : MAP_BASE); // мапа для всіх: опублікована або вшита, що новіша
const mapCur = () => (S.mapD && isOrg() ? S.mapD : mapAll());
const mDraft = () => S.mapD || (S.mapD = JSON.parse(JSON.stringify(mapAll())));
const mId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
let md = null,
  mNoteT = 0,
  mNoteQ = 0;
const mMsg = t => {
  $("mapNote").textContent = t;
  mNoteT = Date.now();
  clearTimeout(mNoteQ);
  mNoteQ = setTimeout(() => {
    mNoteT = 0;
    if (mapOn() && !md) drawCur();
  }, 5000);
}; // повідомлення тримається 5 с, потім знову звичайна підказка
const mItem = () => {
  if (!mSel) return null;
  const t = mSel[0],
    id = mSel.slice(2),
    L = t === "k" ? S.marks || [] : t === "K" ? mapCur().k : t === "B" ? mapCur().b : null,
    o = L && L.find(q => q.id === id);
  return o ? { t, o, L } : null;
};
function mSave(t) {
  if (t !== "k") mDraft().dirty = true;
  save();
}
function mapRaw(v) {
  const D = mDraft(),
    r = Math.round,
    T = Object.keys(MK);
  return cmdMake({
    t: "M",
    v,
    b: D.b.map(o => [r(o.x), r(o.y), r(o.w), r(o.h), r(o.r)].concat(o.n ? [o.n] : [])),
    k: D.k.map(o => [T.indexOf(o.t), r(o.x), r(o.y)].concat(o.n ? [o.n] : [])),
  });
}
function mapTake(c) {
  if (!Array.isArray(c.b) || !Array.isArray(c.k) || !(c.v > 0)) return "bad";
  if (c.v <= mapAll().v) return "old";
  const T = Object.keys(MK),
    N = q => Number(q) || 0,
    X = q => String(q || "").slice(0, 24);
  S.map = {
    v: c.v,
    b: c.b.slice(0, 400).map((o, i) => ({ id: "b" + i, x: N(o[0]), y: N(o[1]), w: N(o[2]), h: N(o[3]), r: N(o[4]), n: X(o[5]) })),
    k: c.k.slice(0, 400).map((o, i) => ({ id: "m" + i, t: T[o[0]] || "point", x: N(o[1]), y: N(o[2]), n: X(o[3]) })),
  };
  if (S.mapD && !S.mapD.dirty && !mEd) S.mapD = null;
  save();
  if (mapOn()) drawMap(true);
  return "ok";
}
const mapUrl = () => `${TABLE_URL}?cfg=1&game=${encodeURIComponent(GAME + "#map")}&t=${Date.now()}`;
async function mapFetch() {
  if (!navigator.onLine || S.sim) return;
  mapFt = Date.now();
  try {
    const r = await (await fetch(mapUrl())).json();
    if (!r.ok || !r.cfg || !r.cfg.raw || r.cfg.v <= mapAll().v) return;
    const c = await cmdOpen(String(r.cfg.raw));
    if (c && c.t === "M" && mapTake(c) === "ok") log("Мапу полігону оновлено");
  } catch {}
}
setTimeout(mapFetch, 3500);
setInterval(mapFetch, STAT_MS);
async function mapPub() {
  const key = GAME_KEY;
  if (!navigator.onLine) return mMsg("Немає інтернету. Чернетку збережено, опублікуй пізніше або покажи QR");
  mMsg("Публікую…");
  $("medPub").disabled = true;
  try {
    const v = Date.now(),
      raw = await mapRaw(v),
      game = GAME + "#map";
    if (raw.length > 8600) {
      mMsg("Забагато об'єктів для однієї мапи: прибери зайві або скороти назви");
      return;
    }
    const D = mDraft(),
      was = JSON.stringify([D.b, D.k]),
      cfg = { v, raw },
      sig = await hmac16(key, "cfg:" + game + "|" + JSON.stringify(cfg));
    await fetch(TABLE_URL, { method: "POST", body: JSON.stringify({ cfg, game, sig }) });
    const r = await (await fetch(mapUrl())).json();
    if (!r.ok || !r.cfg || r.cfg.v !== v || r.cfg.raw !== raw) {
      mMsg("Не підтвердилось: таблиця не зберегла мапу. Спробуй ще раз");
      return;
    }
    mapTake(await cmdOpen(raw));
    if (JSON.stringify([D.b, D.k]) === was) D.dirty = false;
    D.v = v;
    save();
    drawMap(true);
    mMsg("Опубліковано. Гравці отримають мапу, коли відкриють КПК з інтернетом");
  } catch {
    mMsg("Не вдалося опублікувати. Чернетку збережено, спробуй ще раз");
  } finally {
    $("medPub").disabled = false;
  }
}
