// ---------- перекази й рахунки ----------
// Рахунок: MARS|BILL|хто.сума.номер.ім'я.за що. Оплата: MARS|PAY|платник.номер.сума.кому.рахунок.ім'я.
// Платник списує гроші в себе; отримувач зараховує їх з інтернету або сканує QR квитанції.
const pTx = (t, n) =>
  String(t || "")
    .replace(/[|.\n]/g, " ")
    .trim()
    .replace(new RegExp("^(.{" + (n - 1) + "}).{2,}$"), "$1…");
const myRole = () => (isTr() ? "торговець " : S.leader ? "лідер " : cmdFac() ? "заступник " : "") + (S.prof.cs || MY_ID);
function ppl(id, cs) {
  if (!id || id === MY_ID) return;
  S.ppl = [{ id, cs: cs || (S.ppl || []).find(x => x.id === id)?.cs || "" }, ...(S.ppl || []).filter(x => x.id !== id)].slice(0, 6);
}
function payRead(p) {
  if (sig(p[1] + p[2]) !== p[3]) return { e: "ПІДРОБКА: підпис не збігається" };
  const a = p[2].split(".");
  if (p[1] === "ID")
    return a[0] === MY_ID
      ? { e: "Це твій власний QR. Його сканує той, хто платить." }
      : { to: a[0], name: idName(a.slice(1).join(".")), amt: 0, bill: 0, what: "" };
  const r = { to: a[0], amt: Math.floor(+a[1]), bill: +a[2], name: a[3] || "", what: a.slice(4).join(" ") };
  if (r.to === MY_ID) return { e: "Це твій власний рахунок. Його сканує той, хто платить." };
  if (!(r.amt > 0) || !r.bill) return { e: "Рахунок пошкоджено" };
  if (S.used.includes(`BILL:${r.to}.${r.bill}`)) return { e: "Цей рахунок ти вже сплатив. Квитанція: «Рахунок» → «Останні платежі»." };
  return r;
}
const payErr = a => (S.dead ? "Мертві не платять" : !(a > 0) ? "Вкажи суму" : S.bal < a ? `Не вистачає грошей: на рахунку ${S.bal} ₴` : "");
// недоставлені платежі не забуваємо, скільки б їх не було; доставлених тримаємо 20 для списку
const outsAdd = o => {
  let n = 0;
  S.outs = [o, ...(S.outs || [])].filter(x => !x.sent || ++n <= 20);
};
function payMake(r, a) {
  S.payN++;
  S.bal -= a;
  if (r.bill) S.used.push(`BILL:${r.to}.${r.bill}`);
  else S.st.given += a;
  const o = {
    n: S.payN,
    code: mk("PAY", `${MY_ID}.${S.payN}.${a}.${r.to}.${r.bill || 0}.${pTx(S.prof.cs, 20)}`),
    to: r.to,
    name: r.name,
    amt: a,
    what: r.what,
    t: hhmm(),
    sent: 0,
  };
  hist(-a, (r.what ? r.what + " · " : "Кому: ") + (r.name ? r.name + " (" + r.to + ")" : r.to));
  outsAdd(o);
  ppl(r.to, r.name);
  return o;
}
let payReq = null,
  payShown = 0,
  payFrom = ""; // звідки платили: торговець повертається до торгівлі
function payOpen(r) {
  if (S.dead) return showRes({ e: "Мертві не платять" });
  payReq = r;
  payFrom = cur;
  $("paT").textContent = r.bill ? "Рахунок на оплату" : "Переказ";
  $("paWho").textContent = r.name ? r.name + " · " + r.to : "Гравець " + r.to;
  $("paWhat").textContent = r.what || "";
  $("paFix").hidden = !r.amt;
  $("paFix").textContent = r.amt + " ₴";
  $("paEd").hidden = !!r.amt;
  $("payAmt").value = r.amt || "";
  $("payErr").textContent = "";
  payCalc();
  $("payAsk").hidden = false;
  if (!r.amt) setTimeout(() => $("payAmt").focus(), 60);
}
function payCalc() {
  const a = Math.floor(+$("payAmt").value) || 0;
  $("payMk").textContent = a > 0 ? `Заплатити ${a} ₴` : "Заплатити";
  $("paLeft").textContent = `На рахунку ${S.bal} ₴` + (a > 0 && a <= S.bal ? `, залишиться ${S.bal - a} ₴` : "");
  $("payErr").textContent = a > S.bal ? payErr(a) : "";
}
$("payAmt").oninput = payCalc;
$("paQ").innerHTML = [100, 300, 500, 1000].map(x => `<button class="btn" type="button" data-q="${x}">+${x}</button>`).join("");
$("paQ").onclick = e => {
  const b = e.target.closest("[data-q]");
  if (b) {
    $("payAmt").value = (Math.floor(+$("payAmt").value) || 0) + +b.dataset.q;
    payCalc();
  }
};
$("paNo").onclick = () => {
  $("payAsk").hidden = true;
  payReq = null;
};
$("payMk").onclick = () => {
  const a = Math.floor(+$("payAmt").value),
    e = payErr(a);
  if (e || !payReq) return ($("payErr").textContent = e);
  const o = commit(() => payMake(payReq, a));
  if (!o) return ($("payErr").textContent = SAVE_ERR);
  payReq = null;
  $("payAsk").hidden = true;
  tone(1200, 0.1);
  payShow(o);
  draw();
  outsFlush();
};
function payShow(o) {
  payShown = o.n;
  $("pdAmt").textContent = o.amt + " ₴";
  $("pdWho").textContent = (o.name ? o.name + " · " : "") + o.to + (o.what ? " · " + o.what : "") + " · " + o.t;
  qrInto($("payQr"), o.code);
  $("pdCode").textContent = shortMake(o.code);
  payStat();
  $("payDone").hidden = false;
}
function payStat() {
  const o = (S.outs || []).find(x => x.n === payShown);
  if (o)
    $("paySt").textContent = o.sent
      ? "Надіслано через інтернет ✓ Отримувач побачить гроші сам. Якщо в нього немає зв'язку, хай відсканує цей QR або введе код."
      : "Покажи цей QR отримувачу: він сканує його або вводить код вручну, і гроші зараховано. З'явиться інтернет, КПК надішле їх сам.";
}
$("pdOk").onclick = () => {
  $("payDone").hidden = true;
  tab((S.outs || []).find(x => x.n === payShown)?.kasa ? "lead" : payFrom === "trade" ? "trade" : "money");
};
// неотримані платежі КПК досилає сам, щойно є інтернет
let outBusy = false;
async function outsFlush() {
  if (outBusy || S.sim || !navigator.onLine) return;
  outBusy = true;
  let bad = 0;
  try {
    for (const o of (S.outs || []).filter(x => !x.sent)) {
      const r = await cmdSend(o.to, o.code);
      if (/^Не надіслано/.test(r) && ++bad < 3) continue; // скрипт відмовив саме цьому отримувачу: решта не чекає
      if (!/^Надіслано/.test(r)) break;
      const q = (S.outs || []).find(x => x.code === o.code);
      if (q) q.sent = 1;
      save();
      payStat();
      if (cur === "money") drawMoney();
    }
  } catch {}
  outBusy = false;
}
addEventListener("online", () => outsFlush());
setInterval(outsFlush, 45000);
function payFx(a, who) {
  if (simQuiet) return;
  $("useImg").src = COIN_IMG;
  $("useTx").textContent = "+" + a + " ₴";
  $("useSub").textContent = who;
  $("useFx").hidden = false;
  clearTimeout(fxT);
  fxT = setTimeout(() => ($("useFx").hidden = true), 1800);
}
