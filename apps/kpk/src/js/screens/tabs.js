const TABS = () => [...document.querySelectorAll("#bnav button")].filter(b => !b.hidden).map(b => b.dataset.v);
const PARENT = {
  notes: "state",
  journal: "more",
  rate: "more",
  lead: "more",
  money: "state",
  ach: "more",
  profedit: "more",
  detector: "game",
  svc: "more",
  events: "more",
  set: "more",
  trade: "more",
  hist: "state",
  card: "state",
  sim: "game",
  find: "game",
};
["rate", "ach", "profedit", "lead", "events", "trade"].forEach(v =>
  document.querySelector(`#v-${v} .backbar [data-go="state"]`)?.setAttribute("data-go", "more"),
);
let cur = "state";
function fitEv() {
  const e = $("homeEv"),
    h = e.clientHeight;
  [...e.children].forEach((c, i) => (c.hidden = (i + 1) * 30 > h));
}
window.addEventListener("resize", () => setTimeout(fitEv, 50));
// організаторське відкривається лише після пароля, торгівля — ще й торговцю
function mayOpen(v) {
  return isOrg() || (!["sim", "find", "game", "detector"].includes(v) && (v !== "trade" || isTr()));
}
function tab(v, dir) {
  if (simQuiet) return;
  if (!mayOpen(v)) v = "svc";
  if (v === "svc" && isOrg()) v = "game";
  camStop();
  const prev = cur;
  cur = v;
  const top = PARENT[v] || v;
  document.querySelectorAll(".view").forEach(x => x.classList.toggle("on", x.id === "v-" + v));
  document.querySelectorAll("#bnav button").forEach(b => b.classList.toggle("on", b.dataset.v === top));
  document.querySelector(`.mrow[data-go="${v}"]`)?.classList.remove("new");
  if (v === top || !document.querySelector("#v-more .mrow.new")) document.querySelector(`#bnav [data-v="${top}"]`)?.classList.remove("new");
  const vw = $("v-" + v);
  if (vw) {
    vw.scrollTop = 0;
    if (dir && prev !== v) {
      vw.classList.remove("in-l", "in-r");
      void vw.offsetWidth;
      vw.classList.add(dir > 0 ? "in-l" : "in-r");
    }
  }
  tacPlace();
  if (!simQuiet) drawScreen(v);
  if (v === "map" || (v === "state" && S.tac)) {
    gpsOn();
    compOn();
    drawMap(true);
    if (Date.now() - mapFt > 600000) mapFetch();
  } else {
    gpsOff();
    compOff();
    mEd = false;
    mPick = null;
    mRul = null;
  }
  $("dead").classList.toggle("on", S.dead && v !== "sim" && v !== "find");
  if (v === "ach") acEnter();
  if (v === "lead") {
    ldKey = "";
    drawLead();
    $("ldSy").textContent = sqMsg;
    if (Date.now() - sqAt > 10000) sqSync();
  }
  if (v === "game") gRender();
  if (v === "find") fStart();
  else clearInterval(fTm);
  if (v === "sim" || prev === "sim") draw();
}
const shift = d => {
  const N = TABS();
  if (S.prof.reg) tab(N[(N.indexOf(PARENT[cur] || cur) + d + N.length) % N.length]);
};
$("bnav").onclick = e => {
  const b = e.target.closest("[data-v]");
  if (!b) return;
  const N = TABS(),
    d = N.indexOf(b.dataset.v) - N.indexOf(PARENT[cur] || cur);
  tab(b.dataset.v, d || 0);
};
document.addEventListener("click", e => {
  const b = e.target.closest("[data-go]");
  if (b && b.dataset.go === "profedit") {
    const c = b.id === "cardEd";
    PARENT.profedit = c ? "state" : "more";
    document.querySelector("#v-profedit .backbar [data-go]").dataset.go = c ? "card" : "more";
  }
  if (b) tab(b.dataset.go);
  setTimeout(fitEv, 60);
});
addEventListener("keydown", e => {
  if (/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k === "q" || k === "й") shift(-1);
  if (k === "e" || k === "у") shift(1);
});
const mark = v => {
  if (simQuiet || v === cur) return;
  const top = PARENT[v] || v;
  if (top !== cur) document.querySelector(`#bnav [data-v="${top}"]`)?.classList.add("new");
  document.querySelector(`.mrow[data-go="${v}"]`)?.classList.add("new");
};
let seenLog = S.log[0],
  seenHist = `${S.hist.length}|${S.hist[0]?.t}|${S.hist[0]?.what}`;
