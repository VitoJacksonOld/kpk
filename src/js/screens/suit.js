// ---------- костюм ----------
$("suitRep").onclick = $("homeRep").onclick = () => {
  if (S.suit)
    qrShow(
      {
        h: "Ремонт костюма",
        t: `${SUITS[S.suit.k].n} · ${Math.floor(S.suit.dur)} %`,
        n: "Покажи торговцю, він порахує ціну. Потім натисни «Сканувати» в Профілі й наведи камеру на його QR.",
      },
      [{ raw: reprCode() }],
    );
};
let histK = "hp";
const HIST = {
  hp: ["Здоров'я", "За що знімалось і як лікувалось", 1],
  rad: ["Радіація", "Звідки набралась і чим знімалась", -1],
  suit: ["Екіпіювання", "Знос, ремонт і зміни костюма", 1],
  vit: ["Здоров'я та радіація", "Що знімало, що набиралось і чим лікувалось", 1],
};
document.addEventListener("click", e => {
  const b = e.target.closest("[data-hist]");
  if (!b) return;
  histK = b.dataset.hist;
  if (histK !== "suit") histK = "vit";
  drawHist();
  tab("hist");
});
function drawHist() {
  const h = HIST[histK];
  $("hTitle").textContent = h[0];
  $("hSub").textContent = h[1];
  $("histExtra").hidden = histK !== "suit";
  $("vitCard").hidden = histK !== "vit";
  if (histK === "vit") {
    const row = (n, v) => `<div><span>${n}</span><b>${Math.round(v)} %</b><i class="bar"><i style="width:${v}%"></i></i></div>`;
    $("vitCard").innerHTML = row("Здоров'я", S.hp) + row("Радіація", S.rad);
  }
  const list = S.ev.filter(x => (histK === "vit" ? x.k === "hp" || x.k === "rad" : x.k === histK));
  $("hList").innerHTML =
    list
      .map(x => {
        const d = x.d,
          cls = !d ? "" : d * (x.k === "rad" ? -1 : h[2]) > 0 ? "good" : "bad",
          sg = !d ? "" : (d > 0 ? "+" : "−") + Math.abs(d) + " %";
        return `<div class="hrow ${cls}">${x.ic && MED_IMG[x.ic] ? `<img class="mi" src="${MED_IMG[x.ic]}" alt="">` : ""}<span class="x">${esc(x.x)}<span class="t">${x.t}${histK === "vit" ? (x.k === "hp" ? " · здоров'я" : " · радіація") : ""}</span></span><b>${sg}</b></div>`;
      })
      .join("") || `<div class="note">Подій ще немає.</div>`;
}
$("homeScan").onclick = () => scanLive(d => scanIn(d));
$("cardQr").onclick = $("homeId").onclick = () =>
  qrShow({ h: "Мій ID-QR", t: csName(), n: "Покажи лідеру, організатору або тому, хто переказує тобі гроші." }, [{ raw: idCode() }]);
function drawSuit() {
  const su0 = S.suit,
    d0 = su0 && SUITS[su0.k],
    ib = $("bkSuitImg");
  $("coinImg").src = COIN_IMG;
  txt("bkBal", S.bal);
  document.querySelectorAll("[data-cid]").forEach(e => (e.textContent = (e.closest(".bcard") ? "" : "•••• ") + MY_ID));
  document.querySelectorAll("[data-ccs]").forEach(e => (e.textContent = S.prof.cs || "Без позивного"));
  txt("cFac", S.faction || "Вільні");
  ib.hidden = !d0;
  if (d0) {
    ib.src = suitImg(su0.k);
    ib.style.filter =
      su0.dur <= 0 ? "grayscale(1) brightness(.5)" : su0.dur < 50 ? "saturate(.55) brightness(.8) sepia(.35) hue-rotate(-20deg)" : "none";
  }
  // фігура на головному й картинка в «Екіпіюванні»; без костюма лишається темний обрис
  $("char").style.setProperty("--fig", `url("${new URL(suitImg(d0 ? su0.k : "JACK"), document.baseURI).href}")`);
  $("char").style.setProperty("--figf", d0 ? ib.style.filter : "brightness(0) opacity(.45)");
  $("suitIm").hidden = !d0;
  if (d0) {
    $("suitIm").src = ib.src;
    $("suitIm").style.filter = ib.style.filter;
  }
  txt("bkSuitN", d0 ? d0.n : "Без костюма");
  txt("bkSuitD", d0 ? (su0.dur <= 0 ? "Зламаний, захисту немає" : "") : "Костюми продають торговці");
  $("bkSuitBw").hidden = !d0;
  if (d0) {
    $("bkSuitBar").style.width = Math.max(0, Math.min(100, su0.dur)) + "%";
    $("bkSuitBw").classList.toggle("low", su0.dur < 50);
  }
  txt("bkSuitP", d0 ? Math.floor(su0.dur) + " %" : "");
  txt("pFac", S.faction || "Вільні");
  if (cur === "hist") drawHist();
  const su = S.suit,
    d = su && SUITS[su.k];
  txt("suitN", d ? d.n : "Немає костюма");
  $("suitRep").hidden = $("homeRep").hidden = !d || su.dur >= 100;
  txt("suitDur", d ? Math.floor(su.dur) + " %" : "—");
  $("suitBar").style.width = (d ? su.dur : 0) + "%";
  $("suitBar").parentElement.classList.toggle("low", !!d && su.dur < 50);
  $("suitPr").hidden = !d;
  if (!d) {
    txt("suitTx", "Костюми продають торговці: QR-картка під пломбою.");
    return;
  }
  const sp = suitP(),
    f = x => Math.round(x);
  put(
    "suitPr",
    [
      ["Аномальний захист", sp.a],
      ["Радіаційний захист", sp.r],
      ["Псі-захист", sp.p],
    ]
      .map(([n, v]) => `<div><span>${n}</span><b>${f(v)} %</b><i class="bar"><i style="width:${f(v)}%"></i></i></div>`)
      .join(""),
  );
  txt(
    "suitTx",
    [su.dur <= 0 ? "Зламаний, не захищає" : su.dur < 50 ? "Зношений, захист слабшає" : "", d.e ? `Під час викиду: −${f(sp.e)} % шкоди` : ""]
      .filter(Boolean)
      .join(". "),
  );
}
