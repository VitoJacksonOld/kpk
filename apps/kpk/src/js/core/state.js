const $ = id => document.getElementById(id);
const esc = t => String(t).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const hhmm = () => {
  const d = new Date();
  return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
};
const PLACES = [
  { k: "clear", n: "Чисто" },
  { k: "anomWeak", n: "Аномалія — слабка" },
  { k: "anomMid", n: "Аномалія — середня" },
  { k: "anomNear", n: "Аномалія — впритул" },
  { k: "radWeak", n: "Радіація — слабка пляма" },
  { k: "radMid", n: "Радіація — середня пляма" },
  { k: "radStrong", n: "Радіація — центр плями" },
  { k: "base:Вільні", n: "База Вільних (Маяк)" },
  { k: "base:Бандити", n: "База Бандитів" },
  { k: "base:Долг", n: "База Долгу" },
  { k: "base:Воля", n: "База Волі" },
  { k: "base:МСОП", n: "База МСОП" },
  { k: "shelter", n: "Укриття" },
];
const freshProf = () => ({ cs: "", locked: false, reg: false, avatar: "a1", spec: "", bio: "", photo: "" });
const fresh = () => ({
  prof: freshProf(),
  hp: 100,
  rad: 0,
  dead: false,
  why: "",
  revive: 0,
  place: "clear",
  sensHist: false, // датчик має пам'ять зон
  speed: 1,
  sim: false,
  faction: "Вільні",
  bal: 0,
  used: [],
  tq: [], // записи, що чекають відправки в таблицю
  tqN: 0,
  tqT: 0, // коли востаннє надіслано показники
  vodkaUntil: 0,
  anabio: 0,
  poured: 0,
  hist: [],
  ev: [],
  log: [],
  emiStart: 0,
  emiOn: 0,
  emiDone: {},
  cfg: null,
  game: null,
  trader: false,
  sheltered: false,
  t: 0,
  suit: null,
  ach: {},
  sciUntil: 0,
  deaths: 0,
  deadAt: 0,
  notes: {},
  quests: {},
  trk: "", // завдання, яке відстежує гравець
  tac: 0, // тактичний режим: мапа на головному екрані
  snd: 1, // звуки кнопок
  ntf: [], // сповіщення
  ordOut: [], // завдання, які дав лідер
  ldId: "", // ID лідера моєї фракції (ldF): туди записи йдуть через інтернет
  ldF: "",
  kasa: {}, // каси фракцій на цьому телефоні
  ksCfg: {}, // організатор: початкові суми кас
  payN: 0,
  st: {
    alive: 0,
    anomMid: 0,
    anomIn: 0,
    radSec: 0,
    meds: 0,
    vodka: 0,
    vodkaRm: 0,
    exch: 0,
    rev: 0,
    homeRev: 0,
    emiSurv: 0,
    low: 0,
    high: 0,
    darv: 0,
    zagar: 0,
    vstyg: 0,
    vstyg5: 0,
    khim: 0,
    khimOut: 0,
    sci: 0,
    wasSafe: 0,
    aliveTotal: 0,
    earned: 0,
    reanim: 0,
    sciN: 0,
    given: 0,
    qDone: 0,
    audio: 0,
    suits: [],
    absorbed: 0,
    repairs: 0,
    emiDeaths: 0,
  },
});
let S = fresh();
let simQuiet = false; // true — триває автоперевірка: без звуку, малювання, збереження й переходів
// ---- сховище ----
// PLAYER — персонаж; BAK — його копія, не частіше ніж раз на 5 хв; BAD — оригінал, який не вдалося прочитати.
const PLAYER = "kpk-mars-demo",
  BAK = "kpk-mars-bak",
  BAD = "kpk-mars-bad";
const stPut = (k, v) => localStorage.setItem(k, v),
  stDrop = (...list) => list.forEach(k => localStorage.removeItem(k));
// зберігає лише одне вікно КПК (one-window.js): winOwn — це воно; winOff — керування забрало інше вікно
let winOwn = true,
  winOff = false,
  savePend = false,
  bakAt = 0,
  bootRaw = null; // збереження, з якого стартували
// true — дані справді в пам'яті телефона. Гроші й квитанції показуємо лише після цього.
const save = () => {
  if (simQuiet) return true;
  if (winOff) return false;
  if (!winOwn) return (savePend = true); // перші миті запуску: вікно ще не підтверджено, запис піде одразу після цього
  let ok = true;
  const v = JSON.stringify(S);
  try {
    stPut(PLAYER, v);
  } catch {
    try {
      stDrop(BAK); // копія займає місце: персонаж важливіший
      stPut(PLAYER, v);
    } catch {
      ok = false;
    }
  }
  $("saveWarn").hidden = ok;
  if (ok && !S.sim && S.prof.reg && Date.now() - bakAt > 300000) {
    bakAt = Date.now();
    try {
      stPut(BAK, JSON.stringify({ at: bakAt, s: S }));
    } catch {}
  }
  return ok;
};
// усе або нічого: якщо зберегти не вдалося, стан повертається, ніби дії не було
function commit(act) {
  const was = JSON.stringify(S),
    r = act();
  if (save()) return r;
  S = JSON.parse(was);
  return null;
}
const SAVE_ERR = "Телефон не зміг зберегти платіж, тому гроші не списано. Звільни пам'ять телефона й спробуй ще раз.";

// ---- читання збереження ----
const isRec = v => v !== null && typeof v === "object" && !Array.isArray(v);
const LISTS = { log: 0, used: 0, hist: 1, ev: 1, ntf: 1, ordOut: 1, outs: 1, ppl: 1, squad: 1, marks: 1, tq: 1 }; // 0 — рядки, 1 — об'єкти
// Без позивного чи грошей персонажа немає: кидаємо помилку. Решту зіпсованих полів замінюємо порожніми, щоб КПК працював.
function readPlayer(s) {
  if (!isRec(s) || (s.prof !== undefined && !isRec(s.prof)) || (s.bal !== undefined && !Number.isFinite(s.bal)))
    throw new Error("збереження");
  const base = fresh(),
    kind = v => (Array.isArray(v) ? "list" : typeof v === "boolean" ? "number" : typeof v);
  let fixed = false;
  const fix = (o, like) => {
    for (const k in like)
      if (o[k] !== undefined && like[k] !== null && (o[k] === null || kind(o[k]) !== kind(like[k]))) {
        delete o[k];
        fixed = true;
      }
  };
  fix(s, base);
  if (s.st) fix(s.st, base.st);
  if (s.prof) fix(s.prof, base.prof);
  for (const k in LISTS) {
    if (s[k] === undefined || s[k] === null) continue;
    const good = Array.isArray(s[k]) ? s[k].filter(LISTS[k] ? isRec : v => typeof v === "string") : [];
    if (good.length !== s[k].length) {
      s[k] = good;
      fixed = true;
    }
  }
  const p = Object.assign(base, s);
  p.place = "clear";
  p.st = Object.assign(fresh().st, s.st || {});
  p.prof = Object.assign(freshProf(), s.prof || {});
  Object.keys(p.notes).forEach(k => /^ORD/.test(k) && delete p.notes[k]); // накази переїхали з Архіву в «Завдання»
  ["org", "orgPlayers", "sync", "syncQ", "demoN", "theme", "simple"].forEach(k => delete p[k]);
  delete p.prof.weapon;
  delete p.prof.from;
  if (p.prof.locked) p.prof.reg = true;
  return { p, fixed };
}
const keepBad = raw => {
  try {
    if (localStorage.getItem(BAD) === null) stPut(BAD, raw);
  } catch {}
};
function readBak() {
  try {
    const b = JSON.parse(localStorage.getItem(BAK));
    return { at: b.at, p: readPlayer(b.s).p };
  } catch {
    return null;
  }
}
// ---- замість КПК: збереження не читається або КПК уже відкрито ----
function bootBox(title, text, buttons) {
  const box = $("bootBox");
  document.body.replaceChildren(box);
  box.innerHTML = `<h2>${title}</h2><p>${text}</p>`;
  for (const [t, act] of buttons) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = t;
    b.onclick = () => act(b);
    box.append(b);
  }
  box.hidden = false;
}
function recovery() {
  const bak = readBak(),
    again = () => location.reload(),
    list = [["Спробувати ще раз", again]];
  if (bak)
    list.unshift([
      "Відновити копію",
      () => {
        // номери платежів ідуть із запасом: з номером, що вже був, отримувач переказ не прийме
        bak.p.payN += 100;
        bak.p.tqN = (bak.p.tqN || 0) + 1000;
        stPut(PLAYER, JSON.stringify(bak.p));
        again();
      },
    ]);
  list.push([
    "Почати заново",
    b => {
      if (b.textContent !== "Точно? Персонаж буде новий") return (b.textContent = "Точно? Персонаж буде новий");
      stDrop(PLAYER, BAK);
      again();
    },
  ]);
  const d = bak && new Date(bak.at);
  bootBox(
    "Збереження пошкоджено",
    "КПК не може прочитати твого персонажа й нічого не затирав: оригінал лишився в телефоні. " +
      (bak
        ? `Є копія: ${esc(bak.p.prof.cs || "без позивного")}, ${bak.p.bal} ₴, за ${d.toLocaleDateString("uk")} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}.`
        : "Копії немає. Не чисти дані браузера й покажи цей екран організатору."),
    list,
  );
}
// екран «?busy»: інших частин КПК тут немає, тож ні годинник, ні зв'язок не працюють
function busyBox() {
  const name = "kpk-mars-window",
    go = () => location.replace(location.pathname);
  const take = async b => {
    b.disabled = true;
    b.textContent = "Відкриваю…";
    new BroadcastChannel(name).postMessage("take");
    try {
      await navigator.locks.request(name, { signal: AbortSignal.timeout(3000) }, () => {});
    } catch {
      await navigator.locks.request(name, { steal: true }, () => {}); // те вікно заснуло й не відповідає
    }
    go();
  };
  bootBox("КПК уже відкрито", "Він працює в іншому вікні або вкладці. Двом одночасно не можна: загубились би гроші.", [
    ["Працювати тут", take],
  ]);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) navigator.locks.request(name, { ifAvailable: true }, l => l && go()); // те вікно вже закрили
  });
}
// зона, у якій КПК закрили або система вивантажила його з пам'яті: перший gameTick дораховує в ній час, як після сну
let bootP = "";
// викликає збірка одразу після цього файла: false — КПК далі не запускається
function readyToPlay() {
  try {
    if (/[?&]new\b/.test(location.search)) {
      stDrop(PLAYER, BAK, BAD, "kpk-mars-id", "kpk-org-key", "kpk-sim-snap");
      history.replaceState(null, "", location.pathname);
    }
  } catch {}
  if (/[?&]busy\b/.test(location.search)) {
    busyBox();
    return false;
  }
  try {
    bootRaw = localStorage.getItem(PLAYER);
  } catch {} // сховище закрите: КПК працює, але попередить, що нічого не зберігається
  if (bootRaw !== null)
    try {
      const s = JSON.parse(bootRaw),
        place = s && s.place;
      const r = readPlayer(s);
      if (r.fixed) keepBad(bootRaw);
      S = r.p;
      if (S.sensAuto && !S.sim && /^(anom|rad)/.test(place || "")) bootP = place;
    } catch {
      keepBad(bootRaw);
      recovery();
      return false;
    }
  $("ver").textContent = "v" + KPK_VER;
  return true;
}
