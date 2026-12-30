// ---------- лідер дає завдання: кому, текст, мітки на мапі, винагорода ----------
// Мітки завдання: o.mk = [[номер виду, x, y], …], до ORD_MK. Перша — головна, її місце ще й в o.x/o.y (так її розуміють і старі версії).
const ORD_MK = 6;
const mkN = i => (MK[Object.keys(MK)[i]] || MK.point)[0];
let ordMks = [],
  pickTy = 0;
const ordRaw = o =>
    mk(
      "ORD",
      `${MY_ID}~${facN()}~${mkCln(S.prof.cs).slice(0, 20)}~${o.n}~${o.at}${o.to ? ">" + o.to : ""}${o.rw ? "$" + o.rw : ""}${ordMkRaw(o)}~${o.t}`,
    ),
  ordMkRaw = o => (o.mk ? "@" + o.mk.map(([t, x, y]) => `${x},${y},${t}`).join(";") : o.x === undefined ? "" : `@${o.x},${o.y}`),
  ordO = o => ({
    h: o.to ? "Завдання для бійця" : "Завдання для фракції",
    t:
      (o.to ? (o.toN || o.to) + ": " : "") +
      o.t +
      (o.x === undefined ? "" : ` · ${cellOf(o.x, o.y) || "місце на мапі"}`) +
      (o.rw ? ` · ${o.rw} ₴` : ""),
    n: o.to
      ? "Код прийме лише цей боєць: кнопка «Сканувати» в Профілі. Завдання з'явиться в його розділі «Завдання»."
      : "Боєць сканує QR кнопкою «Сканувати» в Профілі, і завдання з'являється в його розділі «Завдання».",
  });
const ordPosDraw = () => {
  $("ordPosT").textContent = ordMks.length
    ? `Мітки (${ordMks.length}): ` + ordMks.map(([t, x, y]) => mkN(t) + (cellOf(x, y) ? " " + cellOf(x, y) : "")).join(", ")
    : "Поставити мітки на мапі";
  $("ordPosX").hidden = !ordMks.length;
  $("ordPos").classList.toggle("am", !!ordMks.length);
};
function ordForm(to = "") {
  ordMks = [];
  ordPosDraw();
  $("ordTo").innerHTML =
    `<option value="">Уся фракція</option>` +
    sqIn()
      .filter(m => m.id !== MY_ID)
      .map(m => `<option value="${esc(m.id)}">${esc(m.cs || m.id)}</option>`)
      .join("");
  $("ordTo").value = to;
  $("ordTx").value = $("ordRw").value = "";
  $("ordRwB").hidden = !S.leader;
  $("ordRwT").textContent = `Винагорода ${ksFrom(S.leader)}, ₴ (необов'язково)`;
  $("ordErr").textContent = "";
  $("ordBox").hidden = false;
  if (to) $("ordTx").focus();
}
$("ldOrd").onclick = () => ordForm();
$("ordNo").onclick = () => {
  $("ordBox").hidden = true;
};
// ---- вибір міток на мапі: вид → дотик по мапі; дотик по мітці прибирає її ----
$("ordPos").onclick = () => {
  $("ordTx").blur();
  $("ordBox").hidden = true;
  mPick = ordMks.map(q => [...q]);
  pickTy = Object.keys(MK).indexOf("point");
  mRul = null;
  mSel = mCur = null;
  pickDraw();
  tab("map");
};
$("ordPosX").onclick = () => {
  ordMks = [];
  ordPosDraw();
};
function pickDraw() {
  $("pickTy").innerHTML = Object.keys(MK)
    .map(
      (t, i) =>
        `<button type="button" data-pt="${i}" class="${i === pickTy ? "on" : ""}" aria-pressed="${i === pickTy}"><svg viewBox="-16 -16 32 32">${mkIcon({ x: 0, y: 0, t }, 1)}</svg>${MK[t][0]}</button>`,
    )
    .join("");
  $("pickOk").textContent = mPick && mPick.length ? `Готово · ${mkPl(mPick.length)}` : "Готово";
}
$("pickTy").onclick = e => {
  const b = e.target.closest("[data-pt]");
  if (!b) return;
  pickTy = +b.dataset.pt;
  pickDraw();
  mMsg(mkN(pickTy) + ": торкнись місця на мапі");
};
function pickTap(x, y, k) {
  const i = mPick.findIndex(q => Math.hypot(q[1] - x, q[2] - y) < 24 * k);
  if (i >= 0) mMsg(`Прибрано: ${mkN(mPick.splice(i, 1)[0][0])}`);
  else if (mPick.length >= ORD_MK) mMsg(`Не більше ${ORD_MK} міток на одне завдання`);
  else {
    const c = [Math.max(0, Math.min(1000, x)), Math.max(0, Math.min(1500, y))].map(Math.round);
    mPick.push([pickTy, ...c]);
    mMsg(mkN(pickTy) + (cellOf(...c) ? " · квадрат " + cellOf(...c) : ""));
  }
  pickDraw();
  drawMap(true);
}
{
  const back = () => {
    mPick = null;
    tab("lead");
    ordPosDraw();
    $("ordBox").hidden = false;
  };
  $("pickNo").onclick = back;
  $("pickOk").onclick = () => {
    ordMks = mPick || [];
    back();
  };
}
$("ordGo").onclick = () => {
  const bad = t => ($("ordErr").textContent = t),
    t = $("ordTx").value.replace(/[|~]/g, " ").replace(/\s+/g, " ").trim().slice(0, 160);
  if (t.length < 3) return bad("Напиши, що треба зробити");
  if (!cmdFac()) return;
  const rw = S.leader ? Math.floor(+$("ordRw").value) || 0 : 0,
    to = sqIn().find(m => m.id === $("ordTo").value);
  if (rw < 0) return bad("Сума не може бути від'ємною");
  if (rw > 0 && rw > ksGet().bal) return bad(`Не вистачає: ${ksGet().bal} ₴`);
  const o = { t, at: hhmm(), n: ldNo() };
  if (rw) o.rw = rw;
  if (to) {
    o.to = to.id;
    o.toN = to.cs;
  }
  if (ordMks.length) {
    o.mk = ordMks;
    [, o.x, o.y] = ordMks[0];
    ordMark("ORD-" + o.n, o);
  }
  S.ordOut = [o, ...(S.ordOut || [])];
  S.ordOut = S.ordOut.filter((q, i) => i < 5 || (q.rw && !q.pd && i < 15)); // невиплачені нагороди не губляться
  log("Завдання фракції: " + t);
  save();
  drawLead();
  $("ordBox").hidden = true;
  const raw = ordRaw(o),
    ids = to
      ? [to.id]
      : sqIn()
          .map(m => m.id)
          .filter(q => q !== MY_ID);
  ldSend(raw, ids, qrShow(ordO(o), [{ raw }]));
};
