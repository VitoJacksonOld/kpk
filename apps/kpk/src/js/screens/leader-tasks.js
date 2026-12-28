// ---------- завдання від лідера фракції ----------
// Приходять кодом ORD (QR або інтернет), лежать у S.orders[ORD-номер] і показуються в «Завданнях» поруч із сюжетними:
// t — текст, by/at — від кого й коли, f — фракція, rw — винагорода, x/y — місце, nw — нове, done — виконано.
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
const ordInfo = o => ["Від лідера: " + esc(o.by), ordCell(o), o.rw ? o.rw + " ₴" : ""].filter(Boolean).join(" · ");
// куди вести на мапі: [x, y, підпис]
function taskPt(id) {
  if (isOrd(id)) {
    const o = S.orders[id];
    return o.x === undefined ? null : [o.x, o.y, ordName(o, 22)];
  }
  const P = MAP.qpts[id] || [];
  return P[Math.min(S.quests[id].step, P.length - 1)] || null;
}
function ordMark(k, o) {
  const L = (S.marks = S.marks || []);
  if (!(o.x >= 0 && o.x <= 1000 && o.y >= 0 && o.y <= 1500) || L.some(m => m.ord === k)) return;
  const m = { id: mId(), t: "point", ord: k, x: o.x, y: o.y, n: o.t.length > 22 ? o.t.slice(0, 21) + "…" : o.t, txt: o.t, at: o.at };
  if (o.by) {
    m.by = o.by;
    m.from = "ord";
  }
  L.push(m);
}
function ordTake(id) {
  const [pid, f, cs, n, atp, ...tx] = id.split("~"),
    [atr, ps] = atp.split("@"),
    [at, rw] = atr.split("$"),
    [px, py] = (ps || "").split(",").map(Number),
    fac = FACS[+f],
    text = tx.join("~").trim();
  if (!text) return { e: "Завдання пошкоджено" };
  if (!fac || S.faction !== fac) return { e: `Це завдання іншої фракції (${fac || "невідома"})` };
  const k = "ORD-" + n;
  S.orders = S.orders || {};
  if (!S.orders[k]) {
    const o = (S.orders[k] = { t: text.slice(0, 160), by: cs || pid, at, f: fac, nw: 1 });
    if (+rw > 0) o.rw = Math.floor(+rw);
    if (ps && px >= 0 && px <= 1000 && py >= 0 && py <= 1500) {
      o.x = px;
      o.y = py;
      ordMark(k, o);
      if (cur !== "map") mark("map");
    }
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
function ordHtml(id, trk) {
  const o = S.orders[id],
    pt = o.x !== undefined;
  return `<div class="hero"><h2>Завдання від лідера</h2><div class="sub">${esc(o.by)} · ${esc(o.at)} · <em>${o.done ? "виконано" : id === trk ? "відстежується" : "у списку"}</em></div></div>
    <div class="pad"><div class="lbl" style="margin-top:0">Що зробити:</div><div class="desc" style="overflow-wrap:anywhere">${esc(o.t)}</div>
    ${pt ? `<div class="lbl">Місце:</div><div class="desc">${ordCell(o)}</div>` : ""}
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
