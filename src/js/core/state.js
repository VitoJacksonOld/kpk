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
  saveVersion: 1,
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
  ordOut: [], // накази, які дав лідер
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
const PLAYER_SAVE = "kpk-mars-demo", SIM_SNAP = "kpk-sim-snap";
const ORGK = "kpk-org-key";
const orgKeyJwk = () => {
  try {
    return JSON.parse(localStorage.getItem(ORGK));
  } catch {
    return null;
  }
};
const isOrg = () => !!orgKeyJwk();
const nowS = () => Math.floor(Date.now() / 1000);
const gtime = (g = S.game) => {
  if (!g || g.st === "wait" || !g.a) return 0;
  return Math.max(0, (g.st === "run" ? nowS() : g.q) - g.a - g.p);
};
const SIM_KEEP = ["compOff", "cfg", "map", "mapD", "pubV", "sensOff", "sensAuto", "prof", "payN", "lb", "snd", "ksCfg"];
const simKeep = () => Object.fromEntries(SIM_KEEP.filter(k => S[k] !== undefined).map(k => [k, S[k]]));

function writePlayer(player) {
  localStorage.setItem(PLAYER_SAVE, JSON.stringify(player));
}
const save = () => {
  if (simQuiet) return;
  try {
    writePlayer(S);
  } catch {}
};

// Старі збереження не мають номера версії. Відсутні поля беремо з fresh,
// але пошкоджені дані не можна підміняти новим персонажем.
function readPlayer(s) {
  const record = v => v !== null && typeof v === "object" && !Array.isArray(v) && !Object.hasOwn(v, "__proto__");
  const text = v => typeof v === "string";
  const flag = v => typeof v === "boolean";
  const list = valid => v => Array.isArray(v) && v.every(valid);
  function check(ok) {
    if (!ok) throw new Error("Некоректне збереження КПК");
  }
  function fields(obj, keys, valid) {
    for (const k of keys) if (obj && k in obj) check(valid(obj[k]));
  }
  check(record(s));
  check(s.saveVersion === undefined || s.saveVersion === 1);
  check(Object.keys(fresh()).some(k => k !== "saveVersion" && Object.hasOwn(s, k)));
  if (s.saveVersion === 1) check("prof" in s && "bal" in s && "sim" in s);
  fields(s, ["prof", "st", "emiDone", "ach", "notes", "quests", "kasa", "ksCfg"], record);
  fields(s, ["quests", "notes"], v => Object.values(v).every(record));
  fields(s, ["log", "used"], list(text));
  fields(s, ["hist", "ntf", "ordOut"], list(record));
  fields(s, ["ev"], list(e => record(e) && text(e.k) && text(e.t)));
  fields(s, ["outs"], list(o => record(o) && text(o.code) && text(o.to) && Number.isSafeInteger(o.n) && Number.isFinite(o.amt)));
  fields(s, ["bal", "hp", "rad", "t", "payN"], Number.isFinite);
  fields(s, ["sim", "simBackup"], flag);
  fields(s, ["faction"], text);
  fields(s.prof, ["cs", "bio", "avatar", "spec", "photo"], text);
  fields(s.prof, ["locked", "reg"], flag);
  fields(s.st, ["suits"], list(text));
  const player = { ...fresh(), ...s, place: "clear", st: { ...fresh().st, ...s.st }, prof: { ...freshProf(), ...s.prof } };
  for (const k of ["org", "orgPlayers", "sync", "syncQ", "demoN", "theme", "simple"]) delete player[k];
  delete player.prof.weapon;
  delete player.prof.from;
  if (player.prof.locked) player.prof.reg = true;
  return player;
}

function readSnapshot() {
  const player = readPlayer(JSON.parse(localStorage.getItem(SIM_SNAP)));
  if (player.sim) throw new Error("Хибна копія персонажа");
  return player;
}
function restoreSnapshot(player) {
  const restored = { ...player, ...simKeep(), sim: false, speed: 1, place: "clear", t: gtime(player.game) };
  writePlayer(restored);
  S = restored;
  try {
    localStorage.removeItem(SIM_SNAP);
  } catch {}
}

function recoveryScreen() {
  const panel = $("saveRecovery");
  document.body.replaceChildren(panel);
  panel.hidden = false;
  $("retrySave").onclick = () => location.reload();
  $("retrySave").focus();
}
// Перший gameTick дорахує час у зоні, де КПК закрили.
let bootP = "";
function loadPlayer() {
  if (/[?&]new\b/.test(location.search)) {
    [PLAYER_SAVE, "kpk-mars-id", ORGK, SIM_SNAP, "kpk-sim-orphan"].forEach(k => localStorage.removeItem(k));
    history.replaceState(null, "", location.pathname);
  }
  const raw = localStorage.getItem(PLAYER_SAVE);
  if (raw === null) return;
  const stored = JSON.parse(raw);
  S = readPlayer(stored);
  if (!S.sim) {
    if (S.sensAuto && typeof stored.place === "string" && /^(anom|rad)/.test(stored.place)) bootP = stored.place;
    return;
  }
  const organizer = isOrg();
  // До версіонування сторонній прапорець sim без копії не давав доступу до симулятора.
  const stale = !organizer && stored.saveVersion === undefined && !S.simBackup && localStorage.getItem(SIM_SNAP) === null;
  if (stale) {
    const backup = localStorage.getItem("kpk-sim-orphan");
    if (backup !== null && backup !== raw) throw new Error("Є невідновлена копія симуляції");
    localStorage.setItem("kpk-sim-orphan", raw);
  }
  const player = stale ? fresh() : readSnapshot();
  if (!organizer) restoreSnapshot(player);
}
function readyToPlay() {
  try {
    loadPlayer();
  } catch {
    recoveryScreen();
    return false;
  }
  $("ver").textContent = "v" + KPK_VER;
  return true;
}
