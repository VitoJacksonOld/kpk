// --- рахунок, який показує отримувач ---
function billOpen(amt, what, list) {
  S.payN++;
  S.bill = { n: S.payN, amt, what: pTx(what, 34), list: list || "", paid: 0 };
  save();
  billDraw();
  $("bill").hidden = false;
}
function billDraw() {
  const b = S.bill;
  if (!b) return;
  const pd = b.paid > 0;
  $("blT").textContent = pd ? "✓ Оплачено" : b.amt ? "До сплати" : "Мій QR для оплати";
  $("blT").className = pd ? "okm" : "sk2";
  $("blAmt").textContent = pd ? b.paid + " ₴" : b.amt ? b.amt + " ₴" : "";
  $("bill").classList.toggle("pd", pd);
  $("blWhat").textContent = pd
    ? (isTr() && b.what ? "Видай:\n" + (b.list || b.what) + "\n\n" : "") + "Від: " + b.by
    : b.what || myRole() + " · " + MY_ID;
  $("blQr").hidden = pd;
  $("blEd").hidden = pd || !!b.amt;
  $("blScan").hidden = pd;
  $("blNo").textContent = pd ? "Готово" : "Закрити";
  $("blNo").classList.toggle("am", pd);
  if (!pd) qrInto($("blQr"), b.amt ? mk("BILL", `${MY_ID}.${b.amt}.${b.n}.${pTx(myRole(), 24)}.${b.what}`) : idCode());
  $("blNote").textContent = pd
    ? b.kasa
      ? "Гроші зараховано " + ksTo(b.kasa) + "."
      : "Гроші зараховано на твій рахунок."
    : "Платник сканує цей QR і тисне «Заплатити». З інтернетом оплата прийде сама. Без інтернету натисни «Сканувати підтвердження» й наведи на QR на його екрані.";
}
function billPaid(a, who) {
  if (simQuiet || !S.bill || $("bill").hidden) return;
  S.bill.paid = a;
  S.bill.by = who;
  billDraw();
  if (cur === "trade") {
    cart = [];
    drawGoods();
  }
}
$("blNo").onclick = () => {
  $("bill").hidden = true;
};
$("blIn").onkeydown = e => {
  if (e.key === "Enter") $("blSet").click();
};
$("blSet").onclick = () => {
  const a = Math.floor(+$("blIn").value);
  if (a > 0) {
    S.bill.amt = a;
    $("blIn").value = "";
    save();
    billDraw();
  }
};
$("blScan").onclick = () =>
  scanLive(d => {
    const r = /^MARS\|PAY\|/.test(d) ? useCode(d) : { e: "Це не підтвердження оплати. Платник має показати QR з екрана «Сплачено»." };
    if (r.e) {
      $("blNote").textContent = r.e;
      tone(220, 0.2);
    }
  });
// поки рахунок відкрито, КПК щокілька секунд питає, чи прийшла оплата
let polBusy = false;
setInterval(async () => {
  if (polBusy || S.sim || $("bill").hidden || !S.bill || S.bill.paid || !navigator.onLine) return;
  polBusy = true;
  try {
    const key = GAME_KEY,
      g = GAME,
      r = await (await fetch(`${TABLE_URL}?top=1&game=${encodeURIComponent(g)}&id=${MY_ID}`)).json();
    if (r.ok && r.cmds && r.cmds.length) await cmdPull(r.cmds, key, g);
  } catch {}
  polBusy = false;
}, 8000);
