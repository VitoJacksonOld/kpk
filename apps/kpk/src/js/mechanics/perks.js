const achTotal = () => ACH.length;
const has = id => (S.ach[id] ? 1 : 0);
// ефективні значення з лімітами
const P = () => ({
  anom: Math.min(10, 5 * has("dance") + 5 * has("walker")),
  dmg: Math.min(5, 3 * has("wolf") + 2 * has("unkill")),
  rad: Math.min(10, 5 * has("liq") + (S.sciUntil > S.t ? 5 : 0)),
  thr: has("glow") ? 25 : 20,
  vodka: 1 + 0.05 * has("tan") + 0.1 * has("cure"),
  vodkaDur: has("bar") ? 660 : 600,
  emi: Math.min(10, 5 * has("made") + 5 * has("chem")),
  med: Math.min(10, 5 * has("hair") + 5 * has("medic")),
  revive: Math.max(600, Math.round(REVIVE_SEC * (1 - 0.05 * has("darwin"))) - 60 * has("phoenix") - 30 * has("legend")),
  repDisc: Math.min(15, 5 * has("arch") + 5 * has("listen") + 5 * has("fix")),
  wear: Math.min(13, 8 * has("fash") + 5 * has("skin")),
  reanim: has("breath") ? 120 : 90,
  heal: 1 + 0.05 * has("first") + 0.1 * has("loyal") + 0.05 * has("rich50"),
  warn: has("vet") ? 30 : 0,
});
const toastQ = [];
let toastBusy = false;
function showToast() {
  if (simQuiet || toastBusy || !toastQ.length) return;
  toastBusy = true;
  const a = toastQ.shift();
  $("toastN").textContent = a.n;
  $("toastP").textContent = a.p;
  $("toast").classList.add("on");
  [659, 880, 1319].forEach((f, i) => tone(f, 0.14, "triangle", 0.06, i * 0.1));
  setTimeout(() => {
    $("toast").classList.remove("on");
    setTimeout(() => {
      toastBusy = false;
      showToast();
    }, 350);
  }, 3500);
}
function checkAch() {
  for (const a of ACH)
    if (!S.ach[a.id] && a.ok()) {
      S.ach[a.id] = hhmm();
      log("Досягнення: " + a.n);
      tqAdd("ach", { name: a.n, perk: a.p });
      toastQ.push(a);
      mark("ach");
    }
  showToast();
}
