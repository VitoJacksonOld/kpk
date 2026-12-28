// ---------- завдання від лідера фракції ----------
// Приходять кодом ORD (QR або інтернет), лежать у S.orders[ORD-номер] і показуються в «Завданнях» поруч із сюжетними:
// t — текст, by/at — від кого й коли, f — фракція, rw — винагорода, mk — мітки (див. task-form.js), x/y — перша з них, me — особисто мені, nw — нове, done — виконано.
const isOrd = id => String(id).startsWith("ORD-");
const ordMine = id => {
  const o = (S.orders || {})[id];
  return !!o && (!o.f || o.f === S.faction); // пішов із фракції — її завдання зникають зі списку
};
const ordAll = () =>
  Object.keys(S.orders || {})
    .filter(ordMine)
    .reverse();
// усі активні завдання: спершу свіжі від лідера, далі сюжетні
const taskAct = () => [
  ...ordAll().filter(id => !S.orders[id].done),
  ...Object.keys(S.quests).filter(id => QUESTS[id] && !S.quests[id].done),
];
const ordName = (o, n = 60) => esc(o.t.length > n ? o.t.slice(0, n - 1).trimEnd() + "…" : o.t);
const ordCell = o => (o.x === undefined ? "" : cellOf(o.x, o.y) ? "квадрат " + cellOf(o.x, o.y) : "місце на мапі");
const ordInfo = o =>
  [
    (o.me ? "Особисто тобі · " : "Від лідера: ") + esc(o.by),
    ordCell(o) + (o.mk && o.mk.length > 1 ? ` і ще ${mkPl(o.mk.length - 1)}` : ""),
    o.rw ? o.rw + " ₴" : "",
  ]
    .filter(Boolean)
    .join(" · ");
// куди вести на мапі: [x, y, підпис]
function taskPt(id) {
  if (isOrd(id)) {
    const o = S.orders[id];
    return o.x === undefined ? null : [o.x, o.y, ordName(o, 22)];
  }
  const P = MAP.qpts[id] || [];
  return P[Math.min(S.quests[id].step, P.length - 1)] || null;
}
// пульсуюче коло навколо місця завдання; q — масштаб
const taskPulse = (x, y, q) =>
  `<circle cx="${x}" cy="${y}" r="${30 * q}" fill="none" stroke="#ffb347" stroke-width="${3 * q}"><animate attributeName="r" values="${22 * q};${38 * q};${22 * q}" dur="1.8s" repeatCount="indefinite"/></circle>`;
// головна мітка кожного завдання лідера пульсує, навіть коли відстежується інше
const ordPulse = (m, k) => (m.ord && m.n ? taskPulse(m.x, m.y, k * 0.75) : "");
// середина пульсуючої мітки: у завдань лідера — значок виду, у сюжетних — крапка
function taskDot(id, p, q) {
  const o = isOrd(id) && S.orders[id],
    t = o && o.mk && Object.keys(MK)[o.mk[0][0]];
  return t && t !== "point" ? mkIcon({ x: p[0], y: p[1], t }, q * 1.1) : `<circle cx="${p[0]}" cy="${p[1]}" r="${8 * q}" fill="#ffb347"/>`;
}
// «x,y,вид;x,y,вид» → [[вид, x, y], …]; у старих кодах виду немає
function ordMkRead(ps) {
  return (ps || "")
    .split(";")
    .map(q => q.split(","))
    .filter(([x, y]) => x && y && +x >= 0 && +x <= 1000 && +y >= 0 && +y <= 1500)
    .slice(0, ORD_MK)
    .map(([x, y, t]) => [MK[Object.keys(MK)[t]] ? +t : Object.keys(MK).indexOf("point"), +x, +y]);
}
function ordMark(k, o) {
  const L = (S.marks = S.marks || []),
    T = Object.keys(MK);
  if (o.x === undefined || L.some(m => m.ord === k)) return;
  (o.mk || [[T.indexOf("point"), o.x, o.y]]).forEach(([t, x, y], i) => {
    const m = {
      id: mId(),
      t: T[t] || "point",
      ord: k,
      x,
      y,
      n: i ? "" : o.t.length > 22 ? o.t.slice(0, 21) + "…" : o.t,
      txt: o.t,
      at: o.at,
    };
    if (o.by) {
      m.by = o.by;
      m.from = "ord";
    }
    L.push(m);
  });
}
function ordTake(id) {
  const [pid, f, cs, n, atp, ...tx] = id.split("~"),
    [atr, ps] = atp.split("@"),
    [att, rw] = atr.split("$"),
    [at, to] = att.split(">"),
    mks = ordMkRead(ps),
    fac = FACS[+f],
    text = tx.join("~").trim();
  if (!text) return { e: "Завдання пошкоджено" };
  if (!fac || S.faction !== fac) return { e: `Це завдання іншої фракції (${fac || "невідома"})` };
  if (to && to !== MY_ID) return { e: "Це завдання для іншого бійця" };
  ldKnow(pid, fac);
  const k = "ORD-" + n;
  S.orders = S.orders || {};
  if (!S.orders[k]) {
    const o = (S.orders[k] = { t: text.slice(0, 160), by: cs || pid, at, f: fac, nw: 1 });
    if (+rw > 0) o.rw = Math.floor(+rw);
    if (to) o.me = 1;
    if (mks.length) {
      o.mk = mks;
      [, o.x, o.y] = mks[0];
      ordMark(k, o);
      if (cur !== "map") mark("map");
    }
    S.trk = k; // нове завдання лідера одразу відстежується
    log("Завдання від лідера: " + (cs || pid));
    mark("journal");
    findTone();
  }
  save();
  draw();
  if (!ldNet) {
    tab("journal");
    ordOpen(k);
  }
  return { ok: "Завдання: " + text + (+rw > 0 ? `\nВинагорода: ${Math.floor(+rw)} ₴` : "") };
}
function ordOpen(k) {
  jSel = k;
  jOpen = true;
  jKey = "";
  delete S.orders[k].nw;
  save();
  drawJ();
}
// рядок у списку завдань
function ordRow(id, trk) {
  const o = S.orders[id];
  return `<div class="jrow${id === trk ? " tr" : ""}"><button class="item ${o.done ? "ok" : ""}" data-q="${id}"><span class="ic"><b>${o.done ? "✓" : "!"}</b></span><span><div class="tt">${ordName(o)}</div><div class="ss">${o.nw ? "Нове · " : ""}${o.done ? "Від лідера: " + esc(o.by) + " · виконано" : ordInfo(o)}</div></span></button>${o.done ? "" : `<button type="button" class="jtr" data-trk="${id}" aria-pressed="${id === trk}">${o.x === undefined ? "Стежити" : "На мапі"}</button>`}</div>`;
}
const ordMkHtml = o =>
  (o.mk || [[Object.keys(MK).indexOf("point"), o.x, o.y]])
    .map(
      ([t, x, y]) =>
        `<div class="omk"><svg viewBox="-16 -16 32 32">${mkIcon({ x: 0, y: 0, t: Object.keys(MK)[t] }, 1)}</svg><span>${mkN(t)}<small>${cellOf(x, y) ? "квадрат " + cellOf(x, y) : "поза сіткою"}</small></span></div>`,
    )
    .join("");
function ordHtml(id, trk) {
  const o = S.orders[id],
    pt = o.x !== undefined;
  return `<div class="hero"><h2>${o.me ? "Особисте завдання" : "Завдання від лідера"}</h2><div class="sub">${esc(o.by)} · ${esc(o.at)} · <em>${o.done ? "виконано" : id === trk ? "відстежується" : "у списку"}</em></div></div>
    <div class="pad"><div class="lbl" style="margin-top:0">Що зробити:</div><div class="desc" style="overflow-wrap:anywhere">${esc(o.t)}</div>
    ${pt ? `<div class="lbl">На мапі:</div>${ordMkHtml(o)}` : ""}
    ${o.rw ? `<span class="reward">Винагорода: ${o.rw} ₴</span><div class="note">Виконай, покажи доказ лідеру, і він видасть гроші.</div>` : ""}
    <div class="row" style="margin-top:14px">${o.done ? `<button class="btn" type="button" data-odel style="flex:1">Видалити</button><button class="btn" type="button" data-oback style="flex:1">Повернути в роботу</button>` : `<button class="btn" type="button" data-odone style="flex:1">Виконано</button>`}</div></div>
    <div class="backbar"><button class="btn back">← До завдань</button>${o.done ? "" : `<button class="btn am" type="button" data-trk="${id}">${pt ? "Показати на мапі" : "Відстежувати"}</button>`}</div>`;
}
// кнопки у вікні завдання; true — натиснуто нашу
function ordClick(e) {
  const o = isOrd(jSel) && S.orders[jSel];
  if (!o) return false;
  if (e.target.closest("[data-odone]")) {
    o.done = hhmm();
    S.marks = (S.marks || []).filter(m => m.ord !== jSel);
    if (S.trk === jSel) S.trk = "";
    log("Завдання лідера виконано: " + ordName(o, 40));
  } else if (e.target.closest("[data-oback]")) {
    delete o.done;
    ordMark(jSel, o);
  } else if (e.target.closest("[data-odel]")) {
    delete S.orders[jSel];
    jOpen = false;
  } else return false;
  jKey = "";
  save();
  draw();
  return true;
}
