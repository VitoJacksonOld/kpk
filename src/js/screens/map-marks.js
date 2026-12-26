// ---------- мітки гравця → лідеру його фракції, через QR без інтернету ----------
// MARS|MRK|ID~номер фракції~позивний~мітка;мітка…  мітка: номер вигляду,x,y,назва. Забагато на один код — кілька кодів, кожен діє сам.
const mkPl = n =>
  n + (n % 10 === 1 && n % 100 !== 11 ? " мітка" : n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? " мітки" : " міток");
const mkCln = t =>
  String(t || "")
    .replace(/[|~;,\n]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
const marksOwn = () => (S.marks || []).filter(m => !m.by && !m.ord);
function marksCodes(kind = "MRK", src = marksOwn()) {
  const T = Object.keys(MK),
    head = `${MY_ID}~${Math.max(0, FACS.indexOf(S.faction))}~${mkCln(S.prof.cs).slice(0, 20)}~`,
    len = q => new TextEncoder().encode(q).length,
    out = [];
  let l = [];
  for (const m of src) {
    const c = `${T.indexOf(m.t)},${Math.round(m.x)},${Math.round(m.y)},${mkCln(m.n)}`;
    if (l.length && len(head + l.join(";") + c) > 260) {
      out.push(l);
      l = [];
    }
    l.push(c);
  }
  if (l.length) out.push(l);
  return out.map(q => ({ n: q.length, raw: mk(kind, head + q.join(";")) }));
}
function marksTake(id, map) {
  const [pid, f, cs, body] = id.split("~"),
    fac = FACS[+f];
  if (!body) return { e: "Мітки пошкоджено" };
  if (pid === MY_ID) return { e: map ? "Це твоя власна мапа. Її сканують бійці" : "Це твої власні мітки. Їх сканує лідер" };
  if (map) {
    if (!fac || S.faction !== fac) return { e: `Це мапа іншої фракції (${fac || "невідома"})` };
  } else {
    if (!cmdFac()) return { e: "Мітки гравця може прийняти лише лідер його фракції або заступник" };
    if (cmdFac() !== fac) return { e: `Цей гравець не з твоєї фракції (${fac || "невідома"})` };
    sqAdd(pid, cs);
  }
  const T = Object.keys(MK),
    L = (S.marks = S.marks || []),
    who = cs || pid;
  let add = 0,
    all = 0;
  for (const q of body.split(";")) {
    const [t, x, y, n] = q.split(","),
      X = +x,
      Y = +y;
    if (!T[+t] || !(X >= 0 && X <= 1000 && Y >= 0 && Y <= 1500)) continue;
    all++;
    const o = L.find(m => m.from === pid && Math.round(m.x) === X && Math.round(m.y) === Y);
    if (!o && map && L.some(m => Math.round(m.x) === X && Math.round(m.y) === Y && m.t === T[+t])) continue;
    if (o) {
      o.t = T[+t];
      if (n) o.n = n.slice(0, 24);
      continue;
    }
    L.push({ id: mId(), t: T[+t], x: X, y: Y, n: (n || "").slice(0, 24), by: who, from: pid, at: hhmm() });
    add++;
  }
  if (!all) return { e: "Мітки пошкоджено" };
  const m = add ? `${who}: на мапу додано ${mkPl(add)}` : `${who}: ці мітки вже є на твоїй мапі`;
  if (add) log("Отримано мітки. " + m);
  layers.marks = 1;
  document.querySelector('#layers [data-l="marks"]').classList.add("on");
  mSel = mCur = null;
  save();
  draw();
  tab("map");
  mMsg(m);
  return { ok: m };
}
// вікно з одним або кількома QR: заголовок, рядок під ним, пояснення
let qrC = [],
  qrI = 0,
  qrO = {};
function qrDraw() {
  const c = qrC[qrI],
    many = qrC.length > 1;
  $("mrkH").textContent = qrO.h;
  $("mrkT").textContent = (c.n ? mkPl(c.n) : qrO.t || "") + (many ? ` · код ${qrI + 1} з ${qrC.length}` : "");
  $("mrkN").textContent = qrO.n + (many ? " Треба відсканувати всі коди." : "");
  $("mrkNx").hidden = !many;
  qrInto($("mrkQr"), c.raw);
}
function qrShow(o, codes) {
  qrO = o;
  qrC = codes;
  qrI = 0;
  qrDraw();
  $("mrkBox").hidden = false;
  return o;
}
$("mkSend").onclick = () => {
  if (!S.faction || S.faction === "Вільні") return mMsg("Ти ще не у фракції, тому лідера немає");
  const C = marksCodes();
  if (C.length) qrShow({ h: "Мітки для лідера", n: "Лідер відкриває «Профіль» → «Сканувати», і мітки з'являються на його мапі." }, C);
};
$("mrkNx").onclick = () => {
  qrI = (qrI + 1) % qrC.length;
  qrDraw();
};
$("mrkOk").onclick = () => {
  $("mrkBox").hidden = true;
};
