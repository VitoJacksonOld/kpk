let sub = 0;
// перенести позначку викиду разом із відміткою укриття й анабіотиком
function emiMove(v) {
  if (S.emiSafe && S.emiSafe === S.emiStart) S.emiSafe = v;
  if (S.anabio && S.anabio === S.emiStart) S.anabio = v;
  S.emiStart = v;
}
// ігровий час рахується від опівночі; коли починається нова доба, таймери зсуваються разом із ним
function autoGame() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  const a = Math.floor(d.getTime() / 1000),
    g = S.game;
  if (!g || g.id !== "auto" || g.a !== a) {
    const old = S.t;
    S.game = { st: "run", seq: 0, id: "auto", a, p: 0, q: 0 };
    S.emiDone = {};
    S.t = gtime();
    const sh = g && g.id === "auto" && g.a ? g.a - a : S.t - old;
    ["vodkaUntil", "sciUntil"].forEach(k => {
      if (S[k]) S[k] = Math.max(0, S[k] + sh);
    });
    if (S.dead) S.deadAt += sh;
    if (S.reviveStart) S.reviveStart = S.reviveStart + sh || 1;
    if (S.emiStart) {
      const v = S.emiStart + sh || 1;
      if (S.t - v < EMI_PRE + EMI_WARN + (S.emiOn || EMI_ON)) emiMove(v);
      else {
        S.emiStart = 0;
        S.emiOn = 0;
      }
    }
  }
}
// згорнутий КПК: пропущений час рахується секунда за секундою. До 90 с — як звичайно. Довше телефон спав, і де був гравець, невідомо:
// чекаємо першого сигналу датчика. Та сама зона (рівень може бути іншим) → рахується весь час; інша або датчик мовчить → у старій зоні лише 60 с, решта як чисто.
// Викид за час сну вбиває, якщо гравець не відмітився в укритті. Виняток: перший сигнал датчика після сну — укриття або база. Понад 6 год — це вже інша сесія, не рахується.
let gapW = null;
const gapEmi = now =>
  !!emiPhase() || !!(S.game && S.cfg && S.cfg.emis && S.cfg.emis.some((m, i) => !(S.emiDone || {})[i] && now >= emAt(m)));
function gapSteps(n, p) {
  const o = S.place;
  S.place = p;
  for (let i = 0; i < n; i++) step();
  S.place = o;
}
function gameTick(nk) {
  autoGame();
  S.speed = 1;
  const gap = gtime() - S.t,
    bp = bootP;
  if (!gap) return;
  bootP = "";
  if (gap < 0 || gap > 21600) {
    S.t += gap;
    gapW = null;
    return;
  }
  if (gap <= 90) {
    gapW = null;
    const m = bp ? Math.min(gap, 60) : 0;
    gapSteps(m, bp);
    for (let i = m; i < gap; i++) step();
    return;
  }
  // датчик із пам'яттю зон: чекаємо його запис, він точніший за будь-яке правило. Не дочекались 40 с — рахуємо по-старому
  const canH = S.sensHist && (sensWant || S.sensAuto) && cur !== "find";
  if (!gapW) gapW = { p: bp || S.place, t: Date.now() + (canH ? 40000 : 15000) };
  if (canH && !gapW.no) {
    const w = gapW;
    if (nk !== undefined) w.nk = nk;
    if (histCh && !w.ask) {
      w.ask = 1;
      const at = Date.now();
      histAsk(gap).then(h => {
        if (gapW !== w || S.sim) return;
        if (h) {
          histApply(h, gtime() - Math.round((Date.now() - at) / 1000), w.p);
          gapW = null;
        } else if (histCh) w.no = 1;
        else w.ask = 0; // зв'язок обірвався — спитаємо після перепідключення
        gameTick(w.nk);
        draw();
        save();
      });
    }
    if (Date.now() < w.t) return;
    nk ??= w.nk;
  }
  const p = gapW.p,
    risk = /^(anom|rad|base)/.test(p),
    em = !S.dead && p !== "shelter" && gapEmi(S.t + gap);
  if ((risk || em) && nk === undefined && (sensWant || S.sensAuto) && Date.now() < gapW.t) return;
  gapW = null;
  const n = !risk || (nk && nk.slice(0, 3) === p.slice(0, 3)) ? gap : 60,
    d0 = S.dead;
  gapSafe = em && !!nk && (nk === "shelter" || isBase(nk));
  try {
    gapSteps(n, p);
    gapSteps(gap - n, "clear");
  } finally {
    gapSafe = false;
  }
  if (S.dead && !d0) S.deadAt = S.t;
} // помер, поки телефон спав: час на реанімацію йде від моменту, коли це стало видно
setInterval(() => {
  if (simQuiet) return;
  if (S.sim) {
    simTick();
    for (let i = 0; i < S.speed; i++) step();
  } else gameTick();
  // звук у реальному часі
  if (!S.dead) {
    // центр радіоактивної плями: лічильник Гейгера «зашкалює»
    const core = radCore();
    const r = core
      ? 60
      : S.place === "radMid"
        ? 24
        : S.place === "radWeak"
          ? 10
          : emiPhase()?.on && !(S.place === "shelter" || isBase(S.place))
            ? 18
            : 0;
    for (let i = 0; i < r; i++) setTimeout(click, Math.random() * 1000);
    if (core) {
      tone(140, 0.95, "sawtooth", 0.03);
    }
    if (S.place.startsWith("anom") && sub++ % (S.place === "anomMid" ? 1 : 2) === 0) tone(1400, 0.08);
    if (emiPhase()?.w && sub % 2 === 0) tone(600 + (sub % 6) * 100, 0.25, "sawtooth", 0.04);
  } else if (S.zombie && !S.reviveStart && sub++ % 4 === 0) {
    tone(95, 0.9, "sawtooth", 0.05);
    tone(70, 0.7, "sawtooth", 0.04, 0.35);
  }
  draw();
  save();
}, 1000);
