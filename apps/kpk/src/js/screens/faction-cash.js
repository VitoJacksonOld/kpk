// ---------- каса фракції (у Бандитів — общак): тримає її КПК лідера ----------
// Початкову суму організатор кладе в QR призначення лідера (поле k). Видача йде звичайним переказом MARS|PAY, тож боєць може мати й старішу версію.
const ksName = f => (f === "Бандити" ? "Общак" : "Каса фракції"),
  ksTo = f => (f === "Бандити" ? "в общак" : "у касу"),
  ksFrom = f => (f === "Бандити" ? "з общака" : "з каси");
function ksGet(f = S.leader) {
  S.kasa = S.kasa || {};
  return (S.kasa[f] = S.kasa[f] || { bal: 0, h: [] });
}
function ksAdd(a, w, f = S.leader) {
  const k = ksGet(f);
  k.bal += a;
  k.h = [{ a, w, t: hhmm() }, ...k.h].slice(0, 20);
  ldKey = "";
}
// початкова сума зараховується один раз на цей телефон
function ksInit(f, a) {
  const k = ksGet(f);
  if (!(a > 0) || k.init) return 0;
  k.init = 1;
  ksAdd(a, "Початкова сума від організатора", f);
  return a;
}
function ksDraw() {
  const box = $("ksBox");
  box.hidden = !S.leader;
  if (!S.leader) return;
  const k = ksGet();
  $("ksT").textContent = ksName(S.leader);
  $("ksB").textContent = k.bal + " ₴";
  $("ksH").innerHTML =
    k.h
      .map(
        x =>
          `<div class="tx"><span>${esc(x.t)} · ${esc(x.w)}</span><b class="${x.a > 0 ? "plus" : "minus"}">${x.a > 0 ? "+" : "−"}${Math.abs(x.a)} ₴</b></div>`,
      )
      .join("") || `<div class="note">Операцій ще немає.</div>`;
}
// вікно: m — out (видати), in (внесок), rw (нагорода за завдання)
let ksM = null;
function ksOpen(m, o) {
  ksM = { m, o, who: (o && o.to && sqIn().find(q => q.id === o.to)) || null };
  $("kwT").textContent = m === "in" ? "Внесок " + ksTo(S.leader) : m === "rw" ? "Видати нагороду" : "Видати " + ksFrom(S.leader);
  $("kwN").textContent = m === "rw" ? "За завдання: " + o.t : m === "in" ? "Впиши суму. Боєць відсканує рахунок і заплатить." : "";
  $("kwA").value = m === "rw" ? o.rw : "";
  $("kwL").textContent = m === "in" ? "" : `${ksName(S.leader)}: ${ksGet().bal} ₴`;
  $("kwE").textContent = "";
  $("kwP").hidden = m === "in";
  ksWho();
  $("kwBox").hidden = false;
}
function ksWho() {
  if (ksM.m === "in") return ($("kwGo").textContent = "Показати рахунок");
  const L = sqIn().filter(q => q.id !== MY_ID);
  if (ksM.who && !L.some(q => q.id === ksM.who.id)) L.unshift(ksM.who);
  $("kwW").innerHTML =
    L.map(
      q =>
        `<button type="button" class="btn${ksM.who && ksM.who.id === q.id ? " am" : ""}" data-kw="${esc(q.id)}">${esc(q.cs || q.id)}</button>`,
    ).join("") || `<div class="note">У списку ще немає бійців. Відскануй його «Мій QR».</div>`;
  $("kwGo").textContent = "Видати";
}
$("kwW").onclick = e => {
  const b = e.target.closest("[data-kw]");
  if (!b) return;
  ksM.who = sqIn().find(q => q.id === b.dataset.kw) || ksM.who;
  $("kwE").textContent = "";
  ksWho();
};
$("kwS").onclick = () =>
  scanLive(d => {
    const p = String(d || "")
        .trim()
        .split("|"),
      bad = t => ($("kwE").textContent = t);
    if (p[0] !== "MARS" || p[1] !== "ID" || p.length !== 4) return bad("Це не код гравця. Потрібен його «Мій QR».");
    if (sig(p[1] + p[2]) !== p[3]) return bad("ПІДРОБКА: підпис не збігається");
    const [id, ...nm] = p[2].split("."),
      full = nm.join("."),
      g = (full.match(/~(\d)$/) || [])[1];
    if (id === MY_ID) return bad("Це твій власний ID");
    if (g !== undefined && FACS[+g] !== S.leader) return bad(`Цей гравець не з твоєї фракції (${FACS[+g] || "невідома"})`);
    ksM.who = { id, cs: idName(full) };
    sqAdd(id, ksM.who.cs);
    bad("");
    ksWho();
  });
$("kwNo").onclick = () => {
  $("kwBox").hidden = true;
};
$("kwGo").onclick = () => {
  const a = Math.floor(+$("kwA").value),
    { m, o, who } = ksM,
    bad = t => ($("kwE").textContent = t);
  if (!(a > 0)) return bad("Вкажи суму");
  if (m === "in") {
    $("kwBox").hidden = true;
    billOpen(a, "Внесок " + ksTo(S.leader));
    S.bill.kasa = S.leader;
    save();
    return;
  }
  if (!who) return bad("Обери бійця або відскануй його QR");
  if (a > ksGet().bal) return bad(`Не вистачає: ${ksGet().bal} ₴`);
  const nm = who.cs || who.id,
    p = commit(() => ksPay(a, m, o, who, nm));
  $("kwBox").hidden = true;
  if (!p) return showRes({ e: SAVE_ERR });
  tone(1200, 0.1);
  draw();
  drawLead();
  payShow(p);
  outsFlush();
};
function ksPay(a, m, o, who, nm) {
  S.payN++;
  ksAdd(-a, (m === "rw" ? "Нагорода: " : "Видано: ") + nm);
  const p = {
    n: S.payN,
    code: mk("PAY", `${MY_ID}.${S.payN}.${a}.${who.id}.0.${pTx((S.leader === "Бандити" ? "Общак" : "Каса") + " " + S.leader, 20)}`),
    to: who.id,
    name: who.cs,
    amt: a,
    what: m === "rw" ? "нагорода" : ksFrom(S.leader),
    t: hhmm(),
    sent: 0,
    kasa: 1,
  };
  outsAdd(p);
  if (m === "rw") (o.pd = o.pd || []).push(nm);
  return p;
}
$("ksOut").onclick = () => ksOpen("out");
$("ksIn").onclick = () => ksOpen("in");
// ---- організатор: скільки грошей отримає кожна фракція ----
function ksCfgDraw() {
  const c = S.ksCfg || {};
  $("gKs").innerHTML = FACS.slice(1)
    .map(
      f =>
        `<div><label>${f === "Бандити" ? "Бандити · общак" : f}</label><input class="f" type="number" inputmode="numeric" min="0" step="100" placeholder="0" data-ks="${f}" value="${c[f] || ""}"></div>`,
    )
    .join("");
}
$("gKs").addEventListener("input", e => {
  const i = e.target.closest("[data-ks]");
  if (!i) return;
  S.ksCfg = S.ksCfg || {};
  S.ksCfg[i.dataset.ks] = Math.max(0, Math.floor(+i.value) || 0);
  save();
});
