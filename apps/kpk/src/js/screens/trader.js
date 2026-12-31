// ---------- торговець: прайс і рахунок ----------
let cart = []; // { n: назва, p: ціна, q: кількість }
const priceOf = () => (S.price && S.price[$("trId").value]) || GOODS;
const goodImg = k => (!k ? COIN_IMG : k.startsWith("SUIT:") ? SUIT_IMG[k.slice(5)] : MED_IMG[k]);
const cartSum = () => cart.reduce((a, c) => a + c.p * c.q, 0),
  cartTx = () => cart.map(c => c.n + (c.q > 1 ? " ×" + c.q : "")).join(", ");
let tOther = false;
function drawGoods() {
  const L = priceOf();
  $("goods").innerHTML =
    L.map((g, i) => {
      const c = cart.find(x => x.n === g.n && x.p === g.p);
      return `<div class="gt"><button type="button" class="g ${c ? "on" : ""}" data-g="${i}"><img src="${goodImg(g.k)}" alt=""><b>${esc(g.s || g.n)}</b><span>${g.p} ₴</span>${c ? `<i>×${c.q}</i>` : ""}</button>${c ? `<button type="button" class="mn" data-gm="${i}" aria-label="Менше">−</button>` : ""}</div>`;
    }).join("") +
    `<div class="gt"><button type="button" class="g ${tOther ? "on" : ""}" data-go2="1"><div class="pl">₴</div><b>Інша сума</b><span>послуга</span></button></div>`;
  $("tOther").hidden = !tOther;
  const t = cartSum();
  $("tTot").textContent = t + " ₴";
  $("tItems").textContent = cart.length ? cartTx() : "Натискай товари, сума порахується сама";
  $("tBill").textContent = t ? `Взяти ${t} ₴` : "Взяти оплату";
  $("tBill").disabled = !t;
  $("tClr").hidden = !t;
}
function cartAdd(n, p) {
  const c = cart.find(x => x.n === n && x.p === p);
  if (c) c.q++;
  else cart.push({ n, p, q: 1 });
  tone(1200, 0.05);
  $("tErr").textContent = "";
  drawGoods();
}
$("goods").onclick = e => {
  const m = e.target.closest("[data-gm]"),
    b = e.target.closest("[data-g]");
  unlock();
  if (m) {
    const g = priceOf()[+m.dataset.gm],
      c = cart.find(x => x.n === g.n && x.p === g.p);
    if (c && --c.q < 1) cart = cart.filter(x => x !== c);
    tone(700, 0.05);
    return drawGoods();
  }
  if (b) {
    const g = priceOf()[+b.dataset.g];
    return cartAdd(g.n, g.p);
  }
  if (e.target.closest("[data-go2]")) {
    tOther = !tOther;
    drawGoods();
    if (tOther) {
      $("v-trade").scrollTop = 0;
      $("amt").focus({ preventScroll: true });
    }
  }
};
$("tQ").innerHTML = [50, 100, 500, 1000].map(x => `<button class="btn" type="button" data-q="${x}">+${x}</button>`).join("");
$("tQ").onclick = e => {
  const b = e.target.closest("[data-q]");
  if (b) $("amt").value = (Math.floor(+$("amt").value) || 0) + +b.dataset.q;
};
$("tAdd").onclick = () => {
  const a = Math.floor(+$("amt").value);
  if (!(a > 0)) return ($("tErr").textContent = "Вкажи суму");
  $("amt").value = "";
  tOther = false;
  cartAdd("Послуга", a);
};
$("amt").onkeydown = e => {
  if (e.key === "Enter") $("tAdd").click();
};
$("tClr").onclick = () => {
  cart = [];
  drawGoods();
};
$("tBill").onclick = () => {
  const t = cartSum();
  if (t) billOpen(t, cartTx(), cart.map(c => c.n + (c.q > 1 ? " ×" + c.q : "")).join("\n"));
};
$("tOut").onclick = $("tPay").onclick = () =>
  scanLive(d => {
    if (/^MARS\|(ID|BILL)\|/.test(d)) return scanIn(d);
    traderScan(d);
  });
const TRT = ["sell", "cash", "price"];
let trCur = "sell";
function trTab(t, dir) {
  trCur = t;
  TRT.forEach(x => {
    const p = $("tp-" + x);
    p.hidden = x !== t;
    p.classList.remove("trL", "trR");
    if (x === t && dir) p.classList.add(dir > 0 ? "trL" : "trR");
  });
  document.querySelectorAll("[data-tt]").forEach(b => b.classList.toggle("on", b.dataset.tt === t));
  $("tBar").hidden = t !== "sell";
  $("tp-price").classList.remove("kb");
  $("v-trade").scrollTop = 0;
}
$("trTabs").onclick = e => {
  const b = e.target.closest("[data-tt]");
  if (b) trTab(b.dataset.tt);
};
function drawPrice(dr) {
  $("tPrice").innerHTML = priceOf()
    .map((g, i) => {
      const k = String(g.k || ""),
        im = k.startsWith("SUIT:") ? SUIT_IMG[k.slice(5)] : MED_IMG[k],
        d = (dr && dr[i]) || [g.n, g.p || ""];
      return `<div class="prc" data-pr="${i}"><span class="pim">${im ? `<img src="${im}" alt="">` : "₴"}</span><input class="f pnm" maxlength="30" data-pn="${i}" value="${esc(d[0])}" placeholder="Товар чи послуга" aria-label="Назва"><button class="pdl" type="button" data-px="${i}" aria-label="Прибрати ${esc(g.n)}">×</button><label class="ppr"><input class="f" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="7" data-pp2="${i}" value="${esc(d[1])}" placeholder="Ціна" aria-label="Ціна"><span>₴</span></label><button class="btn" type="button" data-ps="${i}">Зберегти</button></div>`;
    })
    .join("");
  $("tPrice").querySelectorAll(".prc").forEach(prMark);
}
// чернетки: незбережене в інших рядках не губиться, коли додають чи прибирають позицію
const prDr = () =>
  [...$("tPrice").querySelectorAll(".prc")].map(r => [r.querySelector("[data-pn]").value, r.querySelector("[data-pp2]").value]);
function prMark(r) {
  const g = priceOf()[+r.dataset.pr];
  if (!g) return;
  const n = r.querySelector("[data-pn]").value.trim(),
    p = r.querySelector("[data-pp2]").value.replace(/\D/g, ""),
    ch = n !== g.n || p !== String(g.p || ""),
    b = r.querySelector("[data-ps]");
  r.classList.toggle("ch", ch);
  b.disabled = !ch;
  b.classList.toggle("am", ch);
  if (ch) b.textContent = "Зберегти";
}
function prSave(r) {
  const i = +r.dataset.pr,
    n = pTx(r.querySelector("[data-pn]").value, 30),
    pi = r.querySelector("[data-pp2]"),
    p = Math.floor(+pi.value.replace(/\D/g, ""));
  if (!(p > 0)) {
    pi.classList.add("bad");
    return pi.focus();
  }
  pi.classList.remove("bad");
  priceSet(L => {
    if (n !== L[i].n) {
      L[i].n = n || "Послуга";
      delete L[i].s;
    }
    L[i].p = p;
  });
  r.querySelector("[data-pn]").value = priceOf()[i].n;
  pi.value = p;
  prMark(r);
  const b = r.querySelector("[data-ps]");
  b.textContent = "Збережено ✓";
  document.activeElement?.blur?.();
  setTimeout(() => {
    if (b.disabled) b.textContent = "Зберегти";
  }, 2500);
}
function priceSet(f) {
  const t = $("trId").value,
    L = priceOf().map(g => ({ ...g }));
  f(L);
  S.price = { ...(S.price || {}), [t]: L };
  cart = [];
  save();
  drawGoods();
}
$("tPrice").oninput = e => {
  const r = e.target.closest(".prc");
  if (r) {
    e.target.classList.remove("bad");
    prMark(r);
  }
};
$("tPrice").onkeydown = e => {
  if (e.key === "Enter") {
    const r = e.target.closest(".prc");
    if (r && e.target.matches("input")) prSave(r);
  }
};
// поле стає вгорі екрана, щоб клавіатура його не закривала; ціна виділяється — нову можна вводити одразу
$("tPrice").addEventListener("focusin", e => {
  if (!e.target.matches("input")) return;
  $("tp-price").classList.add("kb");
  if (e.target.dataset.pp2 !== undefined) e.target.select();
  const r = e.target.closest(".prc");
  setTimeout(() => r.scrollIntoView({ block: "start", behavior: "smooth" }), 250);
});
$("tPrice").onclick = e => {
  const v = e.target.closest("[data-ps]");
  if (v) return prSave(v.closest(".prc"));
  const b = e.target.closest("[data-px]");
  if (b) {
    const i = +b.dataset.px,
      d = prDr();
    sure(`Прибрати «${priceOf()[i].n}» з прайсу?`, () => {
      d.splice(i, 1);
      priceSet(L => L.splice(i, 1));
      drawPrice(d);
    });
  }
};
$("tPrAdd").onclick = () => {
  const d = prDr();
  priceSet(L => L.push({ n: "Нова послуга", p: 100 }));
  drawPrice(d);
  const i = $("tPrice").lastElementChild.querySelector("[data-pn]");
  i.focus();
  i.select();
};
$("tPrDef").onclick = () => {
  sure("Повернути стандартні назви й ціни?", () => {
    if (S.price) delete S.price[$("trId").value];
    cart = [];
    save();
    drawPrice();
    drawGoods();
  });
};
if (S.trAt) {
  if (S.price && S.price[S.trAt]) S.price = { T1: S.price[S.trAt] };
  delete S.trAt;
  save();
}
// нові стандартні ціни: у власному прайсі торговця оновлюються лише ті позиції, де він лишив стару стандартну
if (S.price && S.prV !== 2) {
  const O = { ANTI: 400, ANABIO: 1000, "SUIT:JACK": 1000, "SUIT:STALK": 3000, "SUIT:MIL": 6000, "SUIT:SCI": 6000 };
  for (const t in S.price)
    S.price[t].forEach(g => {
      if (O[g.k] && g.p === O[g.k]) g.p = GOODS.find(x => x.k === g.k).p;
    });
}
if (S.prV !== 2) {
  S.prV = 2;
  save();
}
drawPrice();
drawGoods();
let kKey = "";
function drawKasa() {
  const d = new Date().toDateString(),
    t = S.till && S.till.d === d ? S.till : { sum: 0, n: 0 };
  $("trName").textContent = TRADERS[$("trId").value];
  $("trBal").textContent = S.bal + " ₴";
  const k = JSON.stringify([S.bal, t.sum, t.n, (S.sales || [])[0], (S.sales || []).length]);
  if (k === kKey) return;
  kKey = k;
  $("tKasa").innerHTML = `<span>У касі</span><b>${S.bal} ₴</b><span>Сьогодні прийнято</span><b>${t.sum} ₴ · оплат: ${t.n}</b>`;
  $("tSales").innerHTML = (S.sales || []).length
    ? S.sales
        .map(
          x =>
            `<div class="tx"><span>${x.t} · ${esc(x.w || "Оплата")}<br><small style="color:var(--dim)">${esc(x.who)}</small></span><b style="color:var(--ok)">+${x.a} ₴</b></div>`,
        )
        .join("")
    : `<div class="note">Оплат ще не було.</div>`;
}
