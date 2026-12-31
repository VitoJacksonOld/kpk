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
const save = () => {
  if (simQuiet) return;
  try {
    localStorage.setItem("kpk-mars-demo", JSON.stringify(S));
  } catch {}
};
try {
  if (/[?&]new\b/.test(location.search)) {
    ["kpk-mars-demo", "kpk-mars-id", "kpk-org-key", "kpk-sim-snap"].forEach(k => localStorage.removeItem(k));
    history.replaceState(null, "", location.pathname);
  }
} catch {}
try {
  $("ver").textContent = "v" + KPK_VER;
} catch (e) {}
// зона, у якій КПК закрили або система вивантажила його з пам'яті: перший gameTick дораховує в ній час, як після сну
let bootP = "";
try {
  const s = JSON.parse(localStorage.getItem("kpk-mars-demo"));
  if (s) {
    const f = fresh();
    S = Object.assign(f, s);
    if (s.sensAuto && !s.sim && /^(anom|rad)/.test(s.place || "")) bootP = s.place;
    S.place = "clear";
    S.st = Object.assign(fresh().st, s.st || {});
    S.ach = s.ach || {};
    S.notes = s.notes || {};
    S.quests = s.quests || {};
    Object.keys(S.notes).forEach(k => /^ORD/.test(k) && delete S.notes[k]); // накази переїхали з Архіву в «Завдання»
    S.prof = Object.assign(freshProf(), s.prof || {});
    ["org", "orgPlayers", "sync", "syncQ", "demoN", "theme", "simple"].forEach(k => delete S[k]);
    delete S.prof.weapon;
    delete S.prof.from;
    if (S.prof.locked) S.prof.reg = true;
  }
} catch {}
