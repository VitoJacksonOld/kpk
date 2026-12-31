// ---------- здача завдань (телефон торговця) ----------
let pending = null,
  lastTrader = null;
function traderScan(raw) {
  trCard(raw);
  $("tScan").hidden = $("handCard").hidden;
}
function trCard(raw) {
  lastTrader = null;
  const p = String(raw || "")
      .trim()
      .split("|"),
    hc = $("handCard");
  hc.hidden = false;
  $("rwBox").hidden = true;
  pending = null;
  const fail = m => {
    hc.style.borderLeftColor = "var(--red)";
    hc.innerHTML = `<span style="color:#ff8a76">${m}</span>`;
  };
  if (p[0] === "MARS" && p.length === 4 && p[1] === "PAY") {
    const r = useCode(raw);
    if (r.e) return fail(r.e);
    hc.style.borderLeftColor = "var(--ok)";
    hc.innerHTML = `<b style="font:500 18px var(--fh, Oswald),sans-serif;color:var(--ok)">✓ ${esc(r.ok).replace("\n", "<br>")}</b>`;
    cart = [];
    drawGoods();
    return;
  }
  if (p[0] === "MARS" && p.length === 4 && (p[1] === "ID" || p[1] === "BILL")) {
    const r = payRead(p);
    if (r.e) return fail(r.e);
    hc.hidden = true;
    return payOpen(r);
  }
  if (p[0] !== "MARS" || !["HAND", "REPR"].includes(p[1]) || p.length !== 4)
    return fail("Цей QR не для торговця. Підходять: ID чи рахунок гравця, підтвердження оплати, здача завдання, костюм на ремонт.");
  if (sig(p[1] + p[2]) !== p[3]) return fail("ПІДРОБКА: підпис не збігається");
  if (p[1] === "REPR") {
    const [pid, t, dur, disc, ...nm] = p[2].split("."),
      d = SUITS[t],
      me = $("trId").value;
    if (!d) return fail("Невідомий костюм");
    if (+dur >= 100) return fail(`${d.n}: міцність 100 % — ремонт не потрібен`);
    const cost = repairCost(t, +dur, +disc);
    hc.style.borderLeftColor = "var(--or)";
    hc.innerHTML = `<div style="font:500 18px var(--fh, Oswald),sans-serif;color:#fff">${esc(nm.join("."))} <span class="note">· ID ${esc(pid)}</span></div>
      <div>${d.n} · міцність ${dur} %</div><div style="margin-top:2px">Ремонт до 100 %: <b style="color:var(--or2)">${cost} ₴</b>${+disc ? ` <span class="note">(знижка гравця ${disc} %)</span>` : ""}</div>
      <div class="row" style="margin-top:10px"><button class="btn am" id="rpCard" style="flex:1">З рахунку гравця</button><button class="btn" id="rpCash" style="flex:1">Оплачено готівкою</button></div>`;
    const issue = c => {
      S.payN++;
      lastTrader = mk("RPR", `${me}.${pid}.${t}.${c}.${S.payN}`);
      qrInto($("rwQr"), lastTrader);
      $("rwBox").hidden = false;
      $("rwNote").textContent = c
        ? `Гравець сканує цей QR — з його рахунку спишеться ${c} ₴, костюм стане як новий.`
        : "Готівку отримано. Гравець сканує цей QR — костюм стане як новий.";
      tone(1200, 0.1);
    };
    $("rpCard").onclick = () => issue(cost);
    $("rpCash").onclick = () => issue(0);
    return;
  }
  const [pid, qid, ...nm] = p[2].split("."),
    q = QUESTS[qid],
    me = $("trId").value;
  if (!q) return fail("Невідоме завдання");
  if (q.to !== me) return fail(`«${q.n}» здається не тут — ${TRADERS[q.to]}. Нагороду видати не можна.`);
  pending = { pid, qid };
  hc.style.borderLeftColor = "var(--or)";
  hc.innerHTML = `<div style="font:500 18px var(--fh, Oswald),sans-serif;color:#fff">${esc(nm.join("."))} <span class="note">· ID ${esc(pid)}</span></div>
    <div style="margin-top:2px">${q.n} · нагорода <b style="color:var(--or2)">${q.reward} ₴</b></div>
    ${q.items.length ? `<div class="note" style="margin-top:4px">Також видай: <b style="color:var(--fg)">${q.items.join(", ")}</b></div>` : ""}
    <div class="note" style="margin-top:4px">Забери в гравця посилку чи реквізит, якщо він потрібен.</div>
    <button class="btn am" id="rwBtn" style="width:100%;margin-top:10px">Видати нагороду</button>`;
  $("rwBtn").onclick = () => {
    lastTrader = mk("QRWD", `${me}.${pending.pid}.${pending.qid}`);
    qrInto($("rwQr"), lastTrader);
    $("rwNote").textContent =
      "Покажи цей QR гравцю — він сканує його у своєму КПК, і нагорода зарахується. QR спрацює один раз і лише в нього.";
    $("rwBox").hidden = false;
    tone(1200, 0.1);
  };
}
$("trScan").onclick = () => scanLive(d => traderScan(d));
$("tsNo").onclick = () => {
  $("tScan").hidden = $("handCard").hidden = $("rwBox").hidden = true;
};
$("tsAg").onclick = () => {
  $("tsNo").click();
  $("trScan").click();
};
