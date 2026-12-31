// ---------- механіка (1 тік = 1 с ігрового часу) ----------
const isBase = p => p.startsWith("base:");
// укриття від викиду: біля маяка бази/укриття, АБО вже відмітився там під час цього викиду (виходити з зони потім можна)
let gapSafe = false; // лише під час дораховування сну, див. gameTick
const emiSafeNow = () => S.place === "shelter" || isBase(S.place) || (!!S.emiStart && S.emiSafe === S.emiStart) || gapSafe;
// де хто відроджується: у Привида й Х.І.М.І.К. своїх баз у Зоні немає
const HOME = { Привид: "Долг", "Х.І.М.І.К.": "Воля" };
const BASE_N = { Вільні: "Вільних (Маяк)", Бандити: "Бандитів", Долг: "Долгу", Воля: "Волі", МСОП: "МСОП" };
const canBase = b =>
  b === "МСОП" ? S.faction === "МСОП" : S.faction === "Вільні" ? b !== "Бандити" : b === (HOME[S.faction] || S.faction);
const ownBase = () => isBase(S.place) && canBase(S.place.slice(5));
const reviveWhere = () => (S.faction === "Вільні" ? "будь-якій, крім МСОП і Бандитів" : BASE_N[HOME[S.faction] || S.faction]);
// викид: попередження 5 хв, далі сам викид (тривалість EMI_ON)
// EMI_PRE — 30 с, які бачить лише власник перка «Ветеран викидів»
const EMI_PRE = 30,
  EMI_WARN = 300,
  EMI_ON = 600;
const emiPhase = () => {
  if (!S.emiStart) return null;
  const s = S.t - S.emiStart;
  if (s < EMI_PRE) return P().warn ? { w: EMI_PRE + EMI_WARN - s } : null;
  if (s < EMI_PRE + EMI_WARN) return { w: EMI_PRE + EMI_WARN - s };
  const on = S.emiOn || EMI_ON;
  if (s < EMI_PRE + EMI_WARN + on) return { on: EMI_PRE + EMI_WARN + on - s };
  return null;
};
function die(why) {
  S.dead = true;
  S.why = why;
  S.revive = 0;
  S.reviveStart = 0;
  S.zombie = /викид|контролер/.test(why);
  if (/викид/.test(why)) S.st.emiDeaths = (S.st.emiDeaths || 0) + 1;
  S.deaths++;
  S.deadAt = S.t;
  setTimeout(() => {
    try {
      netSync();
    } catch {}
  }, 1500);
  const st = S.st;
  if (S.place === "anomNear") st.darv = 1;
  if (/радіації/.test(why)) st.zagar = 1;
  st.alive = 0;
  st.low = 0;
  st.high = 0;
  st.anomMid = 0;
  log("☠ " + why);
  if (S.suit) {
    if (S.suit.dur <= 0) breakSuit();
    else {
      S.suit.dur = Math.max(0, S.suit.dur - DEATH_WEAR);
      log(`Костюм пошкоджено: −${DEATH_WEAR} %`);
      evt("suit", "Смерть: костюм пошкоджено", -DEATH_WEAR);
    }
  }
  flushAcc();
  evt("hp", "☠ " + why, 0);
  deathTone();
}
const RAD_IN = { radWeak: 30, radMid: 50, radStrong: 80 }; // набір дози, % за хвилину
const RAD_HURT = [2, 3, 5, 8, 12, 18, 27, 40]; // шкода здоров'ю, % за хвилину: доза 20–29, 30–39 … 90–99
const radHurt = r => (r < 20 ? 0 : RAD_HURT[Math.min(7, Math.floor(r / 10) - 2)]);
function step() {
  S.t++;
  if (S.game && S.cfg && S.cfg.emis) {
    S.emiDone = S.emiDone || {};
    S.cfg.emis.forEach((m, i) => {
      if (S.emiDone[i]) return;
      const at = emAt(m),
        s0 = at - EMI_PRE - EMI_WARN;
      if (S.t >= s0) {
        S.emiDone[i] = 1;
        if (S.t < at + m.on && !S.emiStart) {
          S.emiStart = s0;
          S.emiOn = m.on;
          log("Викид за розкладом");
        }
      }
    });
  }
  const e = emiPhase(),
    st = S.st,
    pk = P();
  const safe = emiSafeNow();
  if (S.emiStart && !S.dead && S.emiSafe !== S.emiStart && (S.place === "shelter" || isBase(S.place))) {
    S.emiSafe = S.emiStart;
  }
  // кінець викиду
  if (S.emiStart && S.t - S.emiStart >= EMI_PRE + EMI_WARN + (S.emiOn || EMI_ON)) {
    if (!S.dead) {
      st.emiSurv++;
      if (st.khimOut) st.khim = 1;
    }
    st.khimOut = 0;
    S.emiStart = 0;
    S.emiOn = 0;
  }
  if (S.dead) {
    // відлік стартує біля маяка своєї бази, далі йде сам — можна ходити по базі
    if (!S.reviveStart) {
      if (ownBase() && !canReanim()) {
        S.reviveStart = S.t;
        S.reviveBase = S.place;
        log("Почався відлік відродження");
        tone(880, 0.2, "square", 0.05);
      }
    } else {
      S.revive = S.t - S.reviveStart;
      if (S.revive >= pk.revive) {
        S.dead = false;
        S.hp = 100;
        S.rad = 0;
        S.revive = 0;
        S.reviveStart = 0;
        st.rev++;
        if (S.faction !== "Вільні" || S.reviveBase === "base:Вільні") st.homeRev++;
        log("Відродився на базі");
        evt("hp", "Відродився на базі", 0);
        reviveTone();
      }
    }
    st.wasSafe = safe ? 1 : 0;
    return;
  }
  st.alive++;
  st.aliveTotal++;
  if (e && e.w !== undefined && e.w < 15 && safe && !st.wasSafe) {
    st.vstyg = 1;
    if (e.w < 5) st.vstyg5 = 1;
  }
  st.wasSafe = safe ? 1 : 0;
  st.anomMid = S.place === "anomMid" ? st.anomMid + 1 : 0;
  if (S.place.startsWith("rad")) st.radSec++;
  // аномалії: слабка −30 %/хв, середня −70 %/хв, впритул — миттєва смерть
  if (S.place === "anomNear") {
    S.hp = 0;
    die("Загинув в аномалії");
    return;
  }
  const sp = suitP(),
    aTot = Math.min(PROT_CAP, pk.anom + sp.a),
    rTot = Math.min(PROT_CAP, pk.rad + sp.r),
    eTot = Math.min(PROT_CAP, pk.emi + sp.e);
  const aBase = S.place === "anomMid" ? 70 / 60 : S.place === "anomWeak" ? 30 / 60 : 0;
  // знос: 1 % міцності за кожен поглинутий костюмом % здоров'я, 0,5 % — за % радіації
  if (aBase) {
    const dm = aBase * (1 - aTot / 100);
    S.hp -= dm;
    acc("hp", S.place === "anomMid" ? "Аномалія (середня)" : "Аномалія (слабка)", -dm);
    WEARC = "Знос від аномалії";
    wear((aBase * sp.a) / 100);
  }
  // радіація за хвилину: слабка 30 %, середня 50 %, центр плями 80 %
  const rBase = (RAD_IN[S.place] || 0) / 60;
  if (rBase) {
    const dr = rBase * (1 - rTot / 100);
    S.rad += dr;
    acc("rad", "Радіоактивна пляма", dr);
    WEARC = "Знос від радіації";
    wear(((rBase * sp.r) / 100) * 0.5);
  }
  // викид просто неба: +100 %/хв — з нуля смерть за 1 хв
  let emiHit = false;
  if (e && e.on && !safe) {
    if (S.anabio === S.emiStart) st.khimOut = 1;
    else {
      emiHit = true;
      const de = (100 / 60) * (1 - eTot / 100);
      S.rad += de;
      acc("rad", "Викид просто неба", de);
      WEARC = "Знос від викиду";
      wear((((50 / 60) * sp.e) / 100) * 0.5);
    }
  }
  if (S.vodkaUntil - S.t > 3600) S.vodkaUntil = S.t + 3600; // після стрибка ігрового часу залишок не може перевищувати тривалість
  if (S.vodkaUntil > S.t) {
    const d = Math.min(S.rad, (5 / 60) * pk.vodka);
    S.rad -= d;
    st.vodkaRm += d;
    acc("rad", "Горілка", -d);
  }
  S.rad = Math.max(0, S.rad);
  if (S.rad >= pk.thr) {
    const dh = (radHurt(S.rad) / 60) * (1 - pk.dmg / 100);
    S.hp -= dh;
    acc("hp", "Висока доза радіації", -dh);
  }
  if (ownBase() && S.hp < 100) {
    const hh = Math.min(100 - S.hp, (10 / 60) * pk.heal);
    S.hp += hh;
    acc("hp", "Лікування на базі", hh);
  }
  if (S.t % 60 === 0) flushAcc();
  S.hp = Math.min(100, S.hp);
  if (S.hp > 0 && S.hp < 5) st.low = 1;
  if (S.rad >= 95 && S.rad < 100) st.high = 1;
  if (S.rad >= 100) {
    S.rad = 100;
    die(emiHit ? "Загинув під викидом" : "Смертельна доза радіації");
  } else if (S.hp <= 0) {
    S.hp = 0;
    die(S.place.startsWith("anom") ? "Загинув в аномалії" : "Здоров'я вичерпано");
  }
}
