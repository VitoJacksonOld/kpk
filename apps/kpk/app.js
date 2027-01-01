// Зібрано автоматично з src/. Не правити тут: зміни зникнуть. Див. README.md
boot: {
// ===== src/js/core/config.js
// ---------- налаштування збірки ----------
// чи дає сторінці браузер цю можливість: буває, що вона є, але закрита для вбудованої сторінки
function polOk(n) {
  try {
    const p = document.permissionsPolicy || document.featurePolicy;
    return !p || !p.features().includes(n) || p.allowsFeature(n);
  } catch {
    return true;
  }
}
function btOk() {
  return !!navigator.bluetooth && polOk("bluetooth");
}
const KPK_VER = "6";
const GAME = "МАРС-5"; // назва гри: під нею таблиця тримає розклад, мапу, рейтинг і завдання
const GAME_KEY = "MARS7777777"; // ключ гри: той самий, що у властивостях Google-скрипта. Перед грою замінити в обох місцях
const TABLE_URL = "https://script.google.com/macros/s/AKfycbyzL8pq6CIOJjKpr98LSiNX_8GhqPNnffdYkYtRRy6mVFrFJGx6e94zkjbi3uoTMTRFgA/exec";
const STAT_MS = 1800000; // показники, розклад викидів і мапа йдуть раз на 30 хв (link/table-sync.js)

// ===== src/js/core/state.js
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

// ===== запуск
if (!readyToPlay()) break boot;
// ===== src/js/core/one-window.js
// ---------- КПК працює лише в одному вікні ----------
// Застосунок і вкладка браузера мають спільне сховище: два КПК затирали б одне одному гроші й квитанції.
// Вікно тримає замок. Друге показує «вже відкрито», а кнопкою може забрати керування собі.
const WIN = "kpk-mars-window";
const winChan = typeof BroadcastChannel === "function" ? new BroadcastChannel(WIN) : null;
const winGo = busy => location.replace(location.pathname + (busy ? "?busy" : ""));
let winFree = () => {};
function winLost() {
  if (winOff) return;
  winOff = true;
  winGo(true);
}
function winMine() {
  let raw = bootRaw;
  try {
    raw = localStorage.getItem(PLAYER);
  } catch {}
  if (raw !== bootRaw) return location.reload(); // поки чекали, інше вікно щось записало: читаємо свіже
  winOwn = true;
  if (savePend) save();
}
function winTake(n) {
  navigator.locks
    .request(WIN, { ifAvailable: true }, l => {
      if (!l) return "busy";
      winMine();
      return new Promise(r => (winFree = r));
    })
    .then(
      r => {
        if (r !== "busy") return;
        // щойно закрите або перезавантажене вікно звільняє замок не миттєво
        if (n > 0) setTimeout(winTake, 250, n - 1);
        else winLost();
      },
      e => (winOwn && e.name === "AbortError" ? winLost() : winOwn || winMine()), // AbortError — замок забрали
    );
}
if (navigator.locks && window.isSecureContext) {
  winOwn = false;
  if (winChan)
    winChan.onmessage = e => {
      if (e.data !== "take" || !winOwn || winOff) return;
      save();
      winOff = true;
      winFree();
      winGo(true);
    };
  winTake(8);
}

// ===== src/js/core/dom.js
// ---------- запис у сторінку лише тоді, коли щось справді змінилося ----------
// КПК перемальовується щосекунди. Якщо вміст той самий, DOM не чіпаємо: батарея ціла, а натискання не губиться
// (кнопка, яку створили наново під пальцем, клік не отримує).
const txt = (id, t) => {
  const e = $(id),
    s = String(t);
  if (e.textContent !== s) e.textContent = s;
};
const put = (id, html) => {
  const e = $(id);
  if (e.lastHtml === html) return;
  e.lastHtml = html;
  e.innerHTML = html;
};

// ===== src/js/core/sound.js
// ---------- звук ----------
let ac = null;
const unlock = () => {
  try {
    ac ||= new AudioContext();
    ac.state === "suspended" && ac.resume();
  } catch {}
};
addEventListener("pointerdown", unlock);
function tone(f, d, type = "square", v = 0.06, at = 0) {
  if (!ac || simQuiet) return;
  const o = ac.createOscillator(),
    g = ac.createGain(),
    t = ac.currentTime + at;
  o.type = type;
  o.frequency.value = f;
  g.gain.setValueAtTime(v, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g).connect(ac.destination);
  o.start(t);
  o.stop(t + d + 0.02);
}
const click = () => tone(2200 + Math.random() * 800, 0.012, "square", 0.05);
function deathTone() {
  if (!ac || simQuiet) return;
  const o = ac.createOscillator(),
    g = ac.createGain(),
    t = ac.currentTime;
  o.type = "square";
  o.frequency.value = 1800;
  g.gain.setValueAtTime(0.06, t);
  g.gain.setValueAtTime(0.06, t + 9.8);
  g.gain.linearRampToValueAtTime(0, t + 10);
  o.connect(g).connect(ac.destination);
  o.start(t);
  o.stop(t + 10.05);
}
const reviveTone = () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, "square", 0.05, i * 0.15));
const findTone = () => [880, 1175, 1568].forEach((f, i) => tone(f, 0.1, "sine", 0.05, i * 0.12));

// ===== src/js/data/images.js
// ---------- журнал ----------
const MED_IMG = {
  ANTI: "img/items/anti.webp",
  VODKA: "img/items/vodka.webp",
  ANABIO: "img/items/anabio.webp",
  MED50: "img/items/med50.webp",
  MED75: "img/items/med75.webp",
  SCI: "img/items/sci.webp",
};
const COIN_IMG = "img/items/coin.webp";
const SUIT_IMG = {
  JACK: "img/suits/jack.webp",
  STALK: "img/suits/stalk.webp",
  MIL: "img/suits/mil.webp",
  SCI: "img/suits/sci.webp",
  EXO: "img/suits/exo.webp",
};
// ---- вигляд фракції: img/frames/<ключ>-*.webp (корпус), img/suits/<костюм>-<ключ>.webp ----
const FAC_KEY = { Вільні: "free", Привид: "ghost", "Х.І.М.І.К.": "chem", Бандити: "bandit", Долг: "duty", Воля: "will", МСОП: "msop" };
// фракції, що носять чужий вигляд костюма: решта мають власне фото
const SUIT_AS = {
  SCI: { Привид: "duty", "Х.І.М.І.К.": "will" },
  EXO: { Привид: "free", "Х.І.М.І.К.": "free" },
};
const suitImg = (k, f = S.faction || "Вільні") => `img/suits/${k.toLowerCase()}-${(SUIT_AS[k] || {})[f] || FAC_KEY[f]}.webp`,
  emblemImg = (f = S.faction || "Вільні") => `img/frames/${FAC_KEY[f]}-e.webp`;

// ===== src/js/core/log.js
// ---- історія для блоків: здоров'я, радіація, костюм ----
const evt = (k, x, d = 0, ic = "") => {
  S.ev.unshift({ k, t: hhmm(), x, d: Math.round(d * 10) / 10, ic });
  if (S.ev.length > 200) S.ev.length = 200;
};
const evAcc = {};
const acc = (k, x, v) => {
  if (!v) return;
  const key = k + "|" + x;
  evAcc[key] = (evAcc[key] || 0) + v;
};
const flushAcc = () => {
  for (const key in evAcc) {
    const i = key.indexOf("|"),
      v = evAcc[key];
    if (Math.abs(v) >= 0.5) evt(key.slice(0, i), key.slice(i + 1), v);
    delete evAcc[key];
  }
};
const log = m => {
  ntAdd(m);
  tqEvent(m);
  S.log.unshift(`${hhmm()} ${m}`);
  S.log = S.log.slice(0, 8);
};
const hist = (amt, what) => {
  if (amt > 0) S.st.earned += amt;
  S.hist.unshift({ amt, what, t: hhmm() });
  tqAdd("money", { what, sum: amt });
  S.hist = S.hist.slice(0, 20);
};

// ===== src/js/link/table-queue.js
// ---------- черга записів для таблиці: «Досягнення», «Гроші», «Події» ----------
// Записи чекають у S.tq і йдуть пачкою (table-sync.js). Повтори таблиця відкидає за номером запису.
const TQ_MAX = 400;
// лише події, за якими видно хід гри; дрібниці (аптечки, знос, мітки, профіль) у таблицю не йдуть
const TQ_EV =
  /^(☠|Відродився|Напарник підняв|Організатор |Вступив|Покинув|Тебе |Виключено з|Прийнято у|Ти — |Ти знову|Нове завдання|Завдання|Виконано|Новий запис|Інформація від|Вдягнуто|Костюм «|Псі-удар|Позивний змінено|Реєстрація)/;
const tqLast = {};
function tqAdd(type, d) {
  if (S.sim || simQuiet) return;
  S.tqN = (S.tqN || 0) + 1;
  S.tq = [
    ...(S.tq || []),
    { type, id: `${type}:${GAME}:${MY_ID}:${S.tqN}`, game: GAME, pid: MY_ID, ts: Date.now(), d: { cs: S.prof.cs || "", at: hhmm(), ...d } },
  ].slice(-TQ_MAX);
}
function tqEvent(m) {
  if (!TQ_EV.test(m)) return;
  const k = m.replace(/\d+/g, "");
  if (Date.now() - (tqLast[k] || 0) < 300000) return; // та сама подія поспіль — один рядок на 5 хв
  tqLast[k] = Date.now();
  tqAdd("event", { text: m.slice(0, 160) });
}

// ===== src/js/data/content.js
// ---------- контент (приклади; на грі — свій) ----------
const NOTES = {
  N01: {
    t: "msg",
    n: "Повідомлення з КПК загиблого",
    s: "КПК біля старої водокачки",
    b: [
      ["Сокіл", "Ти де? Ми чекаємо біля мосту вже годину."],
      ["Лис", "Прилад показує, що в тунелі чисто. Йду навпростець."],
      ["Сокіл", "Не лізь туди перед викидом, чуєш?"],
      ["Лис", "Встигну. Скинь гроші, коли вийду."],
    ],
  },
  N02: {
    t: "doc",
    n: "Записка інженера",
    s: "Знайдено в ящику на насосній",
    b: [
      ["", "Засувку №3 заклинило. Ключ від щитової залишив у старого вартового — він знає, де."],
      ["", "Хто знайде — не вмикайте живлення до відбою тривоги."],
    ],
  },
  N03: {
    t: "audio",
    n: "Касета №7",
    s: "Магнітофон у підвалі",
    b: [
      ["Голос", "…запис третій. Фон зростає щодня. Хіміки кажуть — так і має бути."],
      ["Голос", "Я їм не вірю. Наступного тижня йду до них сам."],
    ],
  },
  N05: {
    t: "doc",
    n: "Схема обходу поля",
    s: "Під каменем біля стовпа",
    b: [["", "Від сухого дерева — двадцять кроків на схід, потім уздовж паркану. Гайки кидати обов'язково."]],
  },
  N06: {
    t: "audio",
    n: "Касета без підпису",
    s: "Сховок у трубі",
    b: [["Жіночий голос", "Якщо ти це слухаєш — я не повернулася. Карта в ящику з-під патронів."]],
  },
  N04: {
    t: "msg",
    n: "Перехоплене повідомлення",
    s: "Ефір біля радіовежі",
    b: [
      ["Невідомий", "Вантаж пройде через північний пост о шостій. Охорона — двоє."],
      ["Невідомий", "Після цього повідомлення КПК знищити."],
    ],
  },
};
// a — аномалії, r — радіація, e — викид (%); price — ціна в торговця; rep — ремонт 1 % міцності
// захист у %: a — аномалії, r — радіація, e — викид, p — псі-удар контролера
const SUITS = {
  JACK: { n: "Куртка новачка", a: 10, r: 10, e: 0, p: 0, price: 3000, rep: 26 },
  STALK: { n: "Універсальний захист", a: 20, r: 20, e: 0, p: 10, price: 5000, rep: 48 },
  MIL: { n: "Військовий бронекостюм", a: 30, r: 10, e: 0, p: 40, price: 10000, rep: 96 },
  SCI: { n: "Науковий костюм", a: 15, r: 50, e: 30, p: 50, price: 10000, rep: 98 },
  EXO: { n: "Екзоскелет", a: 40, r: 30, e: 0, p: 20, price: 15000, rep: 130 },
};

// ===== src/js/data/map-base.js
// ---------- основна мапа полігону, вшита в КПК: видно одразу, навіть без інтернету ----------
// Знято з мапи, яку організатор опублікував 30.12.2026 о 18:04 (v — час публікації). Новіша опублікована мапа її замінює.
// Будинок: [x, y, ширина, висота, кут, назва]
const MAP_BASE = {
  v: 1798646668873,
  b: [
    [586, 1169, 36, 20, 0, "МСОП"],
    [429, 1097, 77, 25, 0],
    [433, 945, 72, 26, 0],
    [276, 1102, 65, 21, 0],
    [280, 943, 57, 23, 0],
    [281, 819, 59, 19, 0, "ДОЛГ"],
    [278, 688, 59, 19, 0],
    [279, 548, 59, 19, 0],
    [270, 410, 65, 20, 0],
    [267, 278, 71, 20, 0],
    [450, 280, 93, 18, 0, "ВОЛЯ"],
    [449, 409, 93, 18, 0],
    [444, 546, 79, 18, 0],
    [435, 688, 63, 21, 0],
    [434, 820, 63, 21, 0],
    [583, 1081, 29, 57, 0],
    [664, 1396, 46, 31, 0],
    [595, 868, 21, 77, 0],
    [598, 617, 20, 62, 0],
    [677, 264, 67, 19, 0],
    [668, 615, 23, 35, 0],
    [714, 600, 45, 16, 0, "БАНДИТИ"],
    [864, 607, 45, 16, 0],
    [866, 727, 45, 16, 0, "СТАЛКЕРИ"],
    [859, 884, 51, 19, 0],
  ].map(([x, y, w, h, r, n = ""], i) => ({ id: "b" + i, x, y, w, h, r, n })),
  k: [],
};

// ===== src/js/mechanics/suit.js
const REVIVE_SEC = 900;
const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const PROT_CAP = 60,
  DEATH_WEAR = 15;
// нижче 50 % міцності захист слабшає пропорційно; на нулі — не захищає
const suitK = () => (!S.suit ? 0 : S.suit.dur >= 50 ? 1 : S.suit.dur / 50);
const suitP = () => {
  const k = suitK(),
    d = S.suit && SUITS[S.suit.k];
  return d ? { a: d.a * k, r: d.r * k, e: d.e * k, p: d.p * k } : { a: 0, r: 0, e: 0, p: 0 };
};
const repairCost = (k, dur, disc = 0) => Math.ceil(SUITS[k].rep * (100 - dur) * (1 - disc / 100) - 1e-6);
const reprCode = () => mk("REPR", `${MY_ID}.${S.suit.k}.${Math.floor(S.suit.dur)}.${P().repDisc}.${csName()}`);
const breakSuit = () => {
  if (S.suit) {
    log(`Костюм «${SUITS[S.suit.k].n}» зруйновано`);
    evt("suit", "Костюм зруйновано", 0);
    S.suit = null;
  }
};
// на 0 % костюм ще можна відремонтувати; зникає від наступного удару (урон, радіація, викид, смерть)
let WEARC = "Знос костюма";
const wear = x => {
  if (!S.suit) return;
  if (S.suit.dur <= 0) return breakSuit();
  if (x > 0) {
    const w = x * (1 - P().wear / 100);
    S.st.absorbed += x;
    S.suit.dur = Math.max(0, S.suit.dur - w);
    acc("suit", WEARC, -w);
  }
};
// стандартний прайс, однаковий для всіх чотирьох торговців: k — картинка, n — назва в рахунку, s — напис на плитці, p — ціна (₴). Кожен торговець може змінити свій.

// ===== src/js/data/goods.js
const GOODS = [
  { k: "MED50", n: "Звичайна аптечка", s: "Звичайна", p: 300 },
  { k: "MED75", n: "Армійська аптечка", s: "Армійська", p: 600 },
  { k: "SCI", n: "Наукова аптечка", s: "Наукова", p: 1500 },
  { k: "ANTI", n: "Антирад", p: 800 },
  { k: "VODKA", n: "Горілка", p: 100 },
  { k: "ANABIO", n: "Анабіотик", p: 1500 },
  { k: "SUIT:JACK", n: "Куртка новачка", p: 3000 },
  { k: "SUIT:STALK", n: "Універсальний захист", p: 5000 },
  { k: "SUIT:MIL", n: "Бронекостюм", p: 10000 },
  { k: "SUIT:SCI", n: "Науковий костюм", s: "Науковий костюм", p: 10000 },
  { k: "SUIT:EXO", n: "Екзоскелет", p: 15000 },
];
const TRADERS = { T1: "Торговець" }; // один спільний торговець: роль, прайс і здача завдань однакові в кожного
const PACK_DIR = "pack/",
  PACK_CACHE = "kpk-pack";
let packLoaded = false,
  packV = 0;
const QUESTS = {
  Q1: {
    n: "Посилка",
    who: "Торговець",
    to: "T1",
    d: "Торговцю потрібно, щоб хтось забрав посилку на старому посту й доніс до бази Волі. Що всередині — не питай.",
    steps: ["Забрати посилку на старому посту", "Пройти через міст до бази Волі", "Здати посилку торговцю"],
    reward: 1500,
    items: [],
  },
  Q3: {
    n: "Борг",
    who: "Торговець",
    to: "T1",
    d: "Один сталкер винен торговцю. Віднеси йому розписку — хай знає, що про борг не забули.",
    steps: ["Отримати розписку", "Віднести розписку торговцю"],
    reward: 600,
    items: [],
  },
  Q2: {
    n: "Заміри фону",
    who: "Х.І.М.І.К. · база Волі",
    to: "T1",
    d: "Хімікам потрібні свіжі заміри з трьох точок біля аномального поля. Прилад видадуть на місці.",
    steps: ["Зробити замір на точці А", "Зробити замір на точці Б", "Зробити замір на точці В", "Здати дані торговцю"],
    reward: 800,
    items: ["Наукова аптечка ×1"],
  },
};

// ===== src/js/data/achievements.js
// ---------- досягнення і перки ----------
const ACH = [
  {
    id: "first",
    g: "Виживання",
    n: "Перший раз у Зоні",
    c: "Прожити 2 години без смерті",
    p: "Лікування на базі +5 %",
    ok: () => S.st.alive >= 7200,
    pr: () => [Math.floor(S.st.alive / 60), 120, "хв"],
  },
  {
    id: "wolf",
    g: "Виживання",
    n: "Старий вовк",
    c: "Прожити 5 годин без смерті",
    p: "Урон −3 %",
    ok: () => S.st.alive >= 18000,
    pr: () => [Math.floor(S.st.alive / 60), 300, "хв"],
  },
  {
    id: "hair",
    g: "Виживання",
    n: "На волосинку",
    c: "Мати менше 5 % здоров'я, не загинути й вилікуватися до 50 %",
    p: "Аптечки +5 %",
    ok: () => S.st.low && S.hp >= 50 && !S.dead,
    pr: () => [S.st.low ? 1 : 0, 2, "кроки"],
  },
  {
    id: "unkill",
    g: "Виживання",
    n: "Невбиваний",
    c: "Використати 8 аптечок і не загинути жодного разу за гру",
    p: "Урон −2 %",
    no: () => S.deaths > 0,
    ok: () => S.st.meds >= 8 && S.deaths === 0,
    pr: () => [S.st.meds, 8],
  },
  {
    id: "dance",
    g: "Аномалії",
    n: "Танець з аномалією",
    c: "Простояти 2 хвилини поспіль біля середньої аномалії. Без захисного костюма не вийде",
    p: "Урон від аномалій −5 %",
    ok: () => S.st.anomMid >= 120 && !S.dead,
    pr: () => [S.st.anomMid, 120, "с"],
  },
  {
    id: "walker",
    g: "Аномалії",
    n: "Обхідник",
    c: "Підійти до аномалій 20 разів",
    p: "Урон від аномалій −5 %",
    ok: () => S.st.anomIn >= 20,
    pr: () => [S.st.anomIn, 20],
  },
  {
    id: "darwin",
    g: "Аномалії",
    n: "Дарвінівська премія",
    c: "Загинути в аномалії впритул",
    p: "Відродження на 5 % швидше",
    ok: () => S.st.darv,
  },
  {
    id: "glow",
    g: "Радіація",
    n: "Світлячок",
    c: "Набрати 95 % радіації, не загинути й знизити її до 30 %",
    p: "Радіація шкодить здоров'ю з 25 %, а не з 20 %",
    ok: () => S.st.high && S.rad < 30 && !S.dead,
    pr: () => [S.st.high ? 1 : 0, 2, "кроки"],
  },
  {
    id: "liq",
    g: "Радіація",
    n: "Ліквідатор",
    c: "Провести в радіації 60 хвилин загалом",
    p: "Накопичення радіації −5 %",
    ok: () => S.st.radSec >= 3600,
    pr: () => [Math.floor(S.st.radSec / 60), 60, "хв"],
  },
  { id: "tan", g: "Радіація", n: "Променевий загар", c: "Померти від радіації", p: "Горілка діє на 5 % сильніше", ok: () => S.st.zagar },
  {
    id: "made",
    g: "Викиди",
    n: "Встиг!",
    c: "Забігти в укриття чи на базу, коли до викиду менше 15 секунд",
    p: "Доза від викиду −5 %",
    ok: () => S.st.vstyg,
  },
  {
    id: "chem",
    g: "Викиди",
    n: "Хімія життя",
    c: "Вколоти анабіотик і пережити викид без укриття",
    p: "Доза від викиду −5 %",
    ok: () => S.st.khim,
  },
  {
    id: "vet",
    g: "Викиди",
    n: "Ветеран викидів",
    c: "Пережити 3 викиди",
    p: "Попередження про викид на 30 с раніше",
    ok: () => S.st.emiSurv >= 3,
    pr: () => [S.st.emiSurv, 3],
  },
  {
    id: "medic",
    g: "Медицина й горілка",
    n: "Фельдшер",
    c: "Використати 15 аптечок",
    p: "Аптечки +5 %",
    ok: () => S.st.meds >= 15,
    pr: () => [S.st.meds, 15],
  },
  {
    id: "sci",
    g: "Медицина й горілка",
    n: "Науковий підхід",
    c: "Використати 3 наукові аптечки",
    p: "Кожна наукова аптечка: 10 хв радіація −5 %",
    ok: () => S.st.sciN >= 3,
    pr: () => [S.st.sciN, 3],
  },
  {
    id: "cure",
    g: "Медицина й горілка",
    n: "Лікування по-сталкерськи",
    c: "Зняти горілкою загалом 50 % радіації",
    p: "Горілка діє на 10 % сильніше",
    ok: () => S.st.vodkaRm >= 50,
    pr: () => [Math.floor(S.st.vodkaRm), 50, "%"],
  },
  {
    id: "bar",
    g: "Медицина й горілка",
    n: "Завсідник бару",
    c: "Випити 20 чарок",
    p: "Горілка діє 11 хв замість 10",
    ok: () => S.st.vodka >= 20,
    pr: () => [S.st.vodka, 20],
  },
  {
    id: "breath",
    g: "Медицина й горілка",
    n: "Друге дихання",
    c: "Щоб напарники підняли тебе аптечкою 3 рази",
    p: "Час на реанімацію 2:00 замість 1:30",
    ok: () => S.st.reanim >= 3,
    pr: () => [S.st.reanim, 3],
  },
  {
    id: "coin",
    g: "Гроші",
    n: "Перша копійка",
    c: "Заробити загалом 2000 ₴",
    p: "Без бонусу — лише слава",
    ok: () => S.st.earned >= 2000,
    pr: () => [S.st.earned, 2000, "₴"],
  },
  {
    id: "rich",
    g: "Гроші",
    n: "Багатій",
    c: "Мати на рахунку 20 000 ₴ одночасно",
    p: "Без бонусу — лише слава",
    ok: () => S.bal >= 20000,
    pr: () => [S.bal, 20000, "₴"],
  },
  {
    id: "rich50",
    g: "Гроші",
    n: "Найбагатший сталкер",
    c: "Мати на рахунку 50 000 ₴ одночасно",
    p: "Лікування на базі +5 %",
    ok: () => S.bal >= 50000,
    pr: () => [S.bal, 50000, "₴"],
  },
  {
    id: "gen",
    g: "Гроші",
    n: "Щедра душа",
    c: "Переказати іншим гравцям загалом 3000 ₴",
    p: "Без бонусу — лише слава",
    ok: () => S.st.given >= 3000,
    pr: () => [S.st.given, 3000, "₴"],
  },
  {
    id: "arch",
    g: "Знахідки",
    n: "Архіваріус",
    c: "Знайти 6 записів (КПК, документи, касети)",
    p: "Ремонт костюмів −5 %",
    ok: () => noteN() >= 6,
    pr: () => [noteN(), 6],
  },
  {
    id: "listen",
    g: "Знахідки",
    n: "Слухач",
    c: "Знайти й прослухати 2 аудіозаписи",
    p: "Ремонт костюмів −5 %",
    ok: () => S.st.audio >= 2,
    pr: () => [S.st.audio, 2],
  },
  {
    id: "fash",
    g: "Спорядження",
    n: "Модник",
    c: "Поносити 3 різні костюми за гру",
    p: "Знос костюма −8 %",
    ok: () => S.st.suits.length >= 3,
    pr: () => [S.st.suits.length, 3],
  },
  {
    id: "skin",
    g: "Спорядження",
    n: "Залізна шкура",
    c: "Щоб костюм загалом поглинув 150 % урону",
    p: "Знос костюма −5 %",
    ok: () => S.st.absorbed >= 150,
    pr: () => [Math.floor(S.st.absorbed), 150, "%"],
  },
  {
    id: "fix",
    g: "Спорядження",
    n: "Постійний клієнт",
    c: "Відремонтувати костюм 3 рази",
    p: "Ремонт костюмів −5 %",
    ok: () => S.st.repairs >= 3,
    pr: () => [S.st.repairs, 3],
  },
  {
    id: "phoenix",
    g: "Смерть і повернення",
    n: "Фенікс",
    c: "Відродитися на базі 8 разів",
    p: "Відродження на 1 хв швидше",
    ok: () => S.st.rev >= 8,
    pr: () => [S.st.rev, 8],
  },
  {
    id: "loyal",
    g: "Смерть і повернення",
    n: "Вірний своїм",
    c: "Відродитися 5 разів і щоразу лише на рідній базі (Вільні — на Маяку)",
    p: "Лікування на базі +10 %",
    no: () => S.st.homeRev !== S.st.rev,
    ok: () => S.st.homeRev >= 5 && S.st.homeRev === S.st.rev,
    pr: () => [S.st.homeRev, 5],
  },
  {
    id: "legend",
    g: "Профіль",
    n: "Людина з легендою",
    c: "Заповнити профіль: фото, спеціалізація й легенда від 100 символів",
    p: "Відродження на 30 с швидше",
    ok: () => {
      const p = S.prof;
      return !!(p.locked && p.photo && p.spec && p.bio.length >= 100);
    },
    pr: () => {
      const p = S.prof;
      return [[p.photo, p.spec, (p.bio || "").length >= 100].filter(Boolean).length, 3];
    },
  },
  {
    id: "hSmoke",
    hid: 1,
    g: "Приховані",
    n: "Останні секунди",
    c: "Сховатися від викиду в останні 5 секунд",
    p: "Без бонусу — лише повага",
    ok: () => S.st.vstyg5,
  },
  {
    id: "hCat",
    hid: 1,
    g: "Приховані",
    n: "Дев'ять життів",
    c: "Померти 25 разів за гру",
    p: "Без бонусу — лише повага",
    ok: () => S.deaths >= 25,
  },
  {
    id: "hBroke",
    hid: 1,
    g: "Приховані",
    n: "Все пропито",
    c: "Заробити понад 5000 ₴ і лишитися з нулем на рахунку",
    p: "Без бонусу — лише повага",
    ok: () => S.st.earned >= 5000 && S.bal === 0,
  },
  {
    id: "hVodka",
    hid: 1,
    g: "Приховані",
    n: "Завсідник із печінкою",
    c: "Випити 50 чарок",
    p: "Без бонусу — лише повага",
    ok: () => S.st.vodka >= 50,
  },
  {
    id: "hWard",
    hid: 1,
    g: "Приховані",
    n: "Весь гардероб",
    c: "Поносити 5 різних костюмів за гру",
    p: "Без бонусу — лише повага",
    ok: () => S.st.suits.length >= 5,
  },
];

// ===== src/js/mechanics/perks.js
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

// ===== src/js/mechanics/health.js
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

// ===== src/js/mechanics/clock.js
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

// ===== src/js/mechanics/psi.js
// ---------- контролер: псі-удар ----------
// Маячок контролера «б'є» раз на 10 с і чутний 2 с. Датчик за ці 2 с ловить хвилю кілька разів, тому повтори від того самого маячка 6 с не рахуються.
const PSI_HIT = 30, // % здоров'я за одну хвилю без захисту
  PSI_REPEAT = 6000,
  PSI_SND = "media/controller.mp3";
const psiAt = {};
function psiWave(id) {
  const now = Date.now();
  if (now - (psiAt[id] || -1e9) < PSI_REPEAT) return;
  psiAt[id] = now;
  // шукаючи маячки, організатор не отримує шкоди; на базі й в укритті гравець захищений, як і від аномалій
  if (S.dead || !S.prof.reg || cur === "find" || S.place === "shelter" || isBase(S.place)) return;
  psiHit();
}
function psiHit() {
  const dm = PSI_HIT * (1 - Math.min(PROT_CAP, suitP().p) / 100);
  S.hp = Math.max(0, S.hp - dm);
  evt("hp", "Псі-удар контролера", -dm);
  log("Псі-удар контролера: −" + Math.round(dm) + " %");
  psiFx(dm);
  if (S.hp < 0.01) {
    S.hp = 0;
    die("Розум підкорив контролер");
  }
  draw();
  save();
}

// ===== src/js/core/identity.js
// ---------- коди (демо: підпис спрощений) ----------
const KINDS = {
  MRK: "Мітки гравця",
  FMP: "Мапа фракції",
  GIVE: "Інформація для лідера",
  ORD: "Завдання лідера",
  KICK: "Виключення з фракції",
  DEP: "Заступник лідера",
  ORG: "Режим організатора",
  SUM: "Підсумок гравця",
  BILL: "Рахунок на оплату",
  ID: "ID гравця",
  LEAD: "Призначення лідера",
  JOIN: "Прийняття у фракцію",
  SUIT: "Костюм",
  REPR: "Костюм на ремонт",
  RPR: "Ремонт костюма",
  HAND: "Здача завдання",
  QRWD: "Нагорода за завдання",
  MED50: "Звичайна аптечка",
  MED75: "Армійська аптечка",
  SCI: "Наукова аптечка",
  ANTI: "Антирад",
  VODKA: "Чарка горілки",
  ANABIO: "Анабіотик",
  NOTE: "Запис",
  QST: "Завдання",
  QSTEP: "Точка завдання",
  PAY: "Переказ",
};
const MY_ID = (() => {
  try {
    let v = localStorage.getItem("kpk-mars-id");
    if (!v) {
      const a = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
      v = Array.from(crypto.getRandomValues(new Uint8Array(5)), x => a[x % 32]).join("");
      localStorage.setItem("kpk-mars-id", v);
    }
    return v;
  } catch {
    return "K7F2";
  }
})();
const FACS = ["Вільні", "Привид", "Х.І.М.І.К.", "Бандити", "Долг", "Воля", "МСОП"];
// аватарки сталкерів (зображення, вбудовані у файл)

// ===== src/js/screens/battery.js
// ---------- заряд телефона у верхньому рядку ----------
function batInit() {
  const bt = $("batt"),
    bi = $("batI"),
    bp = $("batPct");
  if (!navigator.getBattery) {
    if (bt) bt.style.display = "none";
    return;
  }
  navigator
    .getBattery()
    .then(b => {
      const up = () => {
        const p = Math.round(b.level * 100);
        bi.style.width = Math.max(4, p) + "%";
        bi.style.background = b.charging ? "#7bd36a" : p <= 15 ? "#e0392b" : p <= 30 ? "#e8a33a" : "";
        bp.textContent = p + "%" + (b.charging ? "⚡" : "");
      };
      up();
      ["levelchange", "chargingchange"].forEach(e => b.addEventListener(e, up));
    })
    .catch(() => {
      bt.style.display = "none";
    });
}
try {
  batInit();
} catch (e) {}

// ===== src/js/screens/avatars.js
const AV_IMG = {
  a1: "img/avatars/a1.webp",
  a2: "img/avatars/a2.webp",
  a3: "img/avatars/a3.webp",
  a4: "img/avatars/a4.webp",
  a5: "img/avatars/a5.webp",
  a6: "img/avatars/a6.webp",
  a7: "img/avatars/a7.webp",
  a8: "img/avatars/a8.webp",
  a9: "img/avatars/a9.webp",
  a10: "img/avatars/a10.webp",
};
const AVATARS = Object.keys(AV_IMG).map(id => ({ id }));
const avUrl = id => AV_IMG[id] || AV_IMG.a1;
const profImg = p => p.photo || (p.avatar ? avUrl(p.avatar) : "");
function avGrid(el, getSel, onPick) {
  el.innerHTML = AVATARS.map(
    a =>
      `<button type="button" data-av="${a.id}" class="${getSel() === a.id ? "on" : ""}" style="background-image:url('${avUrl(a.id)}')" aria-label="Аватар ${a.id.slice(1)}"></button>`,
  ).join("");
  el.onclick = e => {
    const b = e.target.closest("[data-av]");
    if (!b) return;
    onPick(b.dataset.av);
    avGrid(el, getSel, onPick);
  };
}
const csName = () =>
  S.prof.cs ? S.prof.cs + ((S.prof.old || []).length ? " «" + S.prof.old[S.prof.old.length - 1] + "»" : "") : "Без позивного";

// ===== src/js/mechanics/codes.js
const REANIM_HP = { MED75: 15, SCI: 30 }; // скільки здоров'я після підняття: синя (армійська) і жовта (наукова) аптечки
const canReanim = () => S.dead && S.t - S.deadAt < P().reanim && !/радіації|викид|контролер/.test(S.why);
const sig = s => {
  let h = 2166136261;
  for (const c of s) {
    h ^= c.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36).toUpperCase().slice(0, 5);
};
const mk = (kind, id) => `MARS|${kind}|${id}|${sig(kind + id)}`;
// той самий переказ може прийти через QR, інтернет або короткий код (у ньому немає імені): зараховується один раз
const payUsed = id => {
  const k = "PAY:" + id.split(".").slice(0, 4).join(".");
  return S.used.some(u => u === k || u.startsWith(k + "."));
};
function useCode(raw) {
  const p = String(raw).trim().split("|");
  if (p[0] !== "MARS" || p.length !== 4 || !KINDS[p[1]]) return { e: "Це не код КПК Марс" };
  if (sig(p[1] + p[2]) !== p[3]) return { e: "ПІДРОБКА: підпис не збігається" };
  const key = p[1] + ":" + p[2],
    name = KINDS[p[1]];
  const k = p[1],
    id = p[2];
  // записи й завдання — не одноразові для гравця, а «відкриваються»
  if (k === "NOTE") {
    const n = NOTES[id];
    if (!n)
      return {
        e: packLoaded ? "Запис пошкоджено" : "Матеріали гри не завантажено. Відкрий Архів і натисни «Завантажити» (потрібен інтернет).",
      };
    const had = S.notes[id] && !S.notes[id].by; // передане лідеру не рахується за знайдене, поки він сам не відсканує
    if (!had) {
      S.notes[id] = { at: hhmm(), read: false };
      log("Новий запис: " + n.n);
      mark("notes");
    }
    nSel = id;
    nOpen = true;
    nKey = "";
    S.notes[id].read = true;
    save();
    draw();
    tab("notes");
    drawN();
    return { ok: had ? `«${n.n}» вже є в нотатках` : `Новий запис: «${n.n}»` };
  }
  if (k === "FMP") return marksTake(id, true);
  if (k === "GIVE") return giveTake(id);
  if (k === "ORD") return ordTake(id);
  if (k === "KICK") return kickTake(id, key);
  if (k === "DEP") return depTake(id, key);
  if (S.dead && !S.sim) gameTick("clear"); // дорахувати пропущений час, поки гравець ще мертвий: інакше база «долікує» за нього після підняття
  if (S.dead && k !== "PAY" && !((k === "MED75" || k === "SCI") && canReanim()))
    return {
      e: canReanim() ? "Підняти тебе можна армійською або науковою аптечкою" : "Мертвий датчик не приймає кодів. Спершу відродись на базі.",
    };
  if (k === "MRK") return marksTake(id);
  if (k === "QST") {
    const q = QUESTS[id];
    if (!q) return { e: "Невідоме завдання" };
    if (S.quests[id]) return { ok: `«${q.n}» вже в журналі` };
    S.quests[id] = { step: 0, done: false, at: hhmm() };
    log("Нове завдання: " + q.n);
    mark("journal");
    jSel = id;
    save();
    draw();
    tab("journal");
    return { ok: `Нове завдання: «${q.n}»` };
  }
  if (k === "QSTEP") {
    const [qid, si] = id.split("."),
      q = QUESTS[qid],
      st = S.quests[qid];
    if (!q) return { e: "Невідома точка" };
    if (!st) return { e: "Ти не брав цього завдання" };
    if (st.done || +si < st.step) return { ok: "Цей етап уже виконано" };
    if (+si > st.step) return { e: "Ще не час — спершу попередній етап" };
    if (+si === q.steps.length - 1) return { e: "Останній етап здається торговцю: відкрий завдання в журналі й натисни «Здати завдання»" };
    st.step++;
    let m = `Етап виконано: ${q.steps[+si]}`;
    if (st.step >= q.steps.length) {
      st.done = true;
      S.bal += q.reward;
      hist(q.reward, "Нагорода: " + q.n);
      m += `
Завдання виконано! +${q.reward} ₴`;
      log("Виконано: " + q.n);
    } else log(q.n + ": етап " + st.step + "/" + q.steps.length);
    jSel = qid;
    findTone();
    save();
    draw();
    tab("journal");
    return { ok: m };
  }
  if (k === "HAND" || k === "REPR") return { e: "Цей QR сканує торговець у режимі торговця" };
  if (k === "ORG") return { e: "Режим організатора вмикається паролем: Модулі → Налаштування → Службове" };
  if (k === "SUM") return { e: "Це підсумок гравця — його сканує організатор" };
  if (k === "ID" || k === "BILL") return { e: "Відскануй цей код кнопкою «Сканувати» в Профілі, щоб заплатити" };
  if (k === "LEAD") return { e: "Роль лідера видає організатор своїм кодом" };
  if (k === "JOIN") {
    const [fi, pid, , ld] = id.split("."),
      f = FACS[+fi];
    if (S.used.includes(key)) return { e: "Цей QR прийняття вже використано" };
    if (pid !== MY_ID) return { e: "Цей QR прийняття виданий іншому гравцю" };
    if (!f) return { e: "Невідома фракція" };
    if (S.leader) return { e: "Ти лідер фракції — спершу передай лідерство через організатора" };
    if (S.faction === f) return { ok: `Ти вже у фракції ${f}` };
    S.used.push(key);
    const old = S.faction;
    S.faction = f;
    S.deputy = "";
    ldKnow(ld, f);
    log(`Вступив у фракцію: ${f}`);
    const sq = STORY[f],
      nq = sq && !S.quests[sq];
    if (nq) {
      S.quests[sq] = { step: 0, done: false, at: hhmm() };
      jSel = sq;
      log("Нове завдання: " + QUESTS[sq].n);
      mark("journal");
    }
    findTone();
    save();
    draw();
    tab("state");
    return {
      ok:
        `Вітаємо у фракції ${f}!\nРаніше: ${old}. Відроджуєшся тепер на: ${reviveWhere()}` +
        (nq ? `\nСюжетне завдання: «${QUESTS[sq].n}». Воно в «Модулі» → «Завдання»` : ""),
    };
  }
  if (k === "SUIT") {
    const t = id.split("-")[0],
      d = SUITS[t];
    if (!d) return { e: "Невідомий костюм" };
    if (S.used.includes(key)) return { e: `${d.n} №${id}: вже використано` };
    S.used.push(key);
    const old = S.suit && SUITS[S.suit.k].n;
    S.suit = { k: t, dur: 100 };
    evt("suit", "Вдягнуто: " + d.n, 0);
    if (!S.st.suits.includes(t)) S.st.suits.push(t);
    log("Вдягнуто: " + d.n);
    findTone();
    save();
    draw();
    tab("state");
    return {
      ok:
        `${d.n}
Аномалії −${d.a} % · радіація −${d.r} %${d.e ? ` · викид −${d.e} %` : ""}${d.p ? ` · псі −${d.p} %` : ""}` +
        (old
          ? `
Замість: ${old}`
          : ""),
    };
  }
  if (k === "RPR") {
    const [, pid, t, cost] = id.split(".");
    if (S.used.includes(key)) return { e: "Цей ремонт уже використано" };
    if (pid !== MY_ID) return { e: "Цей ремонт виданий іншому гравцю" };
    if (!S.suit || S.suit.k !== t) return { e: "Цей ремонт для іншого костюма" };
    if (+cost > S.bal) return { e: `Недостатньо коштів: ремонт ${cost} ₴, на рахунку ${S.bal} ₴` };
    S.used.push(key);
    if (+cost) {
      S.bal -= +cost;
      hist(-cost, "Ремонт: " + SUITS[t].n);
    }
    evt("suit", "Ремонт у торговця", 100 - S.suit.dur);
    S.suit.dur = 100;
    S.st.repairs++;
    log("Костюм відремонтовано");
    findTone();
    save();
    draw();
    tab("state");
    return {
      ok:
        `${SUITS[t].n} відремонтовано · 100 %` +
        (+cost
          ? `
Списано ${cost} ₴`
          : "\nОплачено готівкою"),
    };
  }
  if (k === "QRWD") {
    const [tr, pid, qid] = id.split("."),
      q = QUESTS[qid],
      st = S.quests[qid];
    if (S.used.includes(key)) return { e: "Цю нагороду вже отримано" };
    if (!q) return { e: "Невідоме завдання" };
    if (pid !== MY_ID) return { e: "Ця нагорода видана іншому гравцю" };
    if (!st) return { e: "Ти не брав цього завдання" };
    if (st.done) return { e: "Завдання вже здано" };
    if (st.step < q.steps.length - 1) return { e: "Завдання ще не виконано до кінця" };
    if (tr !== q.to) return { e: `Це завдання здається не тут — ${TRADERS[q.to]}` };
    const rw = q.reward;
    S.used.push(key);
    st.step = q.steps.length;
    st.done = true;
    S.st.qDone++;
    S.bal += rw;
    hist(rw, "Нагорода: " + q.n);
    log("Виконано: " + q.n);
    jSel = qid;
    findTone();
    save();
    draw();
    tab("journal");
    return {
      ok:
        `Завдання «${q.n}» здано!
+${rw} ₴ на рахунок` +
        (rw > q.reward ? ` (бонус +${rw - q.reward} ₴)` : "") +
        (q.items.length
          ? `
Забери в торговця: ${q.items.join(", ")}`
          : ""),
    };
  }
  if (S.used.includes(key) || (k === "PAY" && payUsed(id)))
    return { e: k === "PAY" ? "Цей переказ уже зараховано" : `${name} №${id}: вже використано` };
  if (k === "PAY") {
    const [from, , amt, to, bill, ...nm] = id.split("."),
      who = (nm.join(".") || "гравець") + " (" + from + ")";
    if (from === MY_ID) return { e: "Це твій власний переказ — покажи його отримувачу" };
    if (to && to !== MY_ID) return { e: "Цей переказ виданий іншому гравцю" };
    if (!(+amt > 0)) return { e: "Невідома сума" };
    S.used.push(key);
    const b = +bill && S.bill && S.bill.n === +bill ? S.bill : null;
    if (b && b.kasa) ksAdd(+amt, "Внесок: " + (nm.join(".") || from), b.kasa);
    else {
      S.bal += +amt;
      hist(+amt, (b && b.what ? b.what + " · " : "Від ") + who);
    }
    ppl(from, nm.join("."));
    if (+bill && isTr()) {
      const d = new Date().toDateString();
      if (!S.till || S.till.d !== d) S.till = { d, sum: 0, n: 0 };
      S.till.sum += +amt;
      S.till.n++;
      S.sales = [
        { t: hhmm(), a: +amt, w: (b && (b.list || "").replace(/\n/g, ", ")) || (b && b.what) || "", who },
        ...(S.sales || []),
      ].slice(0, 30);
    }
    log(`Отримано ${amt} ₴ від ${who}`);
    findTone();
    billPaid(+amt, who);
    payFx(+amt, who);
    save();
    draw();
    return { ok: `Отримано ${amt} ₴\nВід: ${who}` };
  }
  if (S.dead) {
    const sci = k === "SCI",
      hp = REANIM_HP[k];
    S.used.push(key);
    S.dead = false;
    S.hp = hp;
    S.revive = 0;
    S.reviveStart = 0;
    S.st.reanim++;
    S.st.meds++;
    evt("hp", `Напарник підняв тебе (${sci ? "наукова" : "армійська"} аптечка)`, hp);
    if (sci) {
      const r = S.rad;
      S.rad = 0;
      if (r) evt("rad", name, -r, k);
      S.st.sci = 1;
      S.st.sciN++;
      if (S.ach.sci) S.sciUntil = S.t + 600;
    }
    log("Напарник підняв тебе");
    reviveTone();
    save();
    draw();
    return { ok: `${name} №${id}\nНапарник підняв тебе · здоров'я ${hp} %` };
  }
  if (p[1] === "ANABIO" && !emiPhase()) return { e: "Анабіотик діє лише на оголошений викид. Збережи його до тривоги." };
  S.used.push(key);
  const pk = P(),
    mm = 1 + pk.med / 100;
  if (["MED50", "MED75", "SCI"].includes(p[1])) S.st.meds++;
  const hp0 = S.hp,
    rad0 = S.rad;
  if (p[1] === "MED50") S.hp = Math.min(100, S.hp + 30 * mm);
  if (p[1] === "MED75") S.hp = Math.min(100, S.hp + 60 * mm);
  if (p[1] === "SCI") {
    S.hp = 100;
    S.rad = 0;
    S.st.sci = 1;
    S.st.sciN++;
    if (S.ach.sci) S.sciUntil = S.t + 600;
  }
  if (p[1] === "ANTI") S.rad = 0;
  if (p[1] === "VODKA") {
    S.vodkaUntil = Math.min(Math.max(S.vodkaUntil, S.t) + pk.vodkaDur, S.t + 3600);
    S.st.vodka++;
    evt("rad", "Випито чарку горілки", 0);
  }
  if (MED_IMG[p[1]]) {
    const dh = Math.round(S.hp - hp0),
      dr = Math.round(rad0 - S.rad),
      parts = [];
    if (dh > 0) parts.push("+" + dh + " % здоров'я");
    if (dr > 0) parts.push("−" + dr + " % радіації");
    useFx(
      p[1],
      p[1] === "VODKA"
        ? "−" + Math.round(5 * pk.vodka * 10) / 10 + " % рад/хв"
        : p[1] === "ANABIO"
          ? "Захист від викиду"
          : parts.join(" · ") || (p[1] === "ANTI" ? "Радіації не було" : "Здоров'я повне"),
      name,
    );
  }
  if (S.hp !== hp0) evt("hp", name, S.hp - hp0, MED_IMG[p[1]] ? p[1] : "");
  if (S.rad !== rad0) evt("rad", name, S.rad - rad0, MED_IMG[p[1]] ? p[1] : "");
  if (p[1] === "ANABIO") S.anabio = S.emiStart;
  log(`${name} №${p[2]} використано`);
  findTone();
  save();
  draw();
  return {
    ic: p[1],
    ok:
      `${name} №${p[2]}\nСправжній код · застосовано` +
      (p[1] === "VODKA"
        ? `\n−${Math.round(5 * P().vodka * 10) / 10} % радіації щохвилини, ${P().vodkaDur / 60} хв`
        : p[1] === "ANABIO"
          ? "\nЦей викид ти переживеш де завгодно"
          : ""),
  };
}

// ===== src/js/mechanics/short-code.js
// ---------- короткий код оплати: замість QR його можна продиктувати й набрати вручну ----------
// просто ID         K7F2A                    — кому платити
// рахунок           K7F2A-300-12-Q4T         — кому-сума-номер-перевірка
// підтвердження     K7F2A-300-7-12-Q4TX      — від кого-сума-номер-рахунок-перевірка; підходить лише отримувачу
// Перевірка ловить помилку набору. O й 0, I й 1 у ній не розрізняються.
const scChk = (s, n) => sig(s).slice(0, n).replace(/O/g, "0").replace(/I/g, "1"),
  scName = id => [...(S.ppl || []), ...(S.squad || [])].find(x => x.id === id)?.cs || "";
// повний код із QR → короткий
function shortMake(raw) {
  const p = String(raw).split("|"),
    a = (p[2] || "").split(".");
  if (p[1] === "ID") return a[0];
  if (p[1] === "BILL") return [a[0], a[1], a[2], scChk("B" + a.slice(0, 3).join("."), 3)].join("-");
  if (p[1] === "PAY") return [a[0], a[2], a[1], a[4] || 0, scChk("P" + [a[0], a[1], a[2], a[3], a[4] || 0].join("."), 4)].join("-");
  return "";
}
// набране вручну → повний код; не короткий код повертається як є, з помилкою — { e }
function shortOpen(v) {
  v = String(v).trim();
  if (/^MARS\|/i.test(v)) return v;
  const a = v
      .toUpperCase()
      .split(/[\s\-–—._]+/)
      .filter(Boolean),
    bad = { e: "У коді помилка. Перевір букви й цифри." };
  if (!/^[A-Z2-9]{4,5}$/.test(a[0] || "")) return v;
  const id = a[0],
    nm = pTx(scName(id), 20);
  if (a.length === 1) return mk("ID", `${id}.${nm}`);
  if (!a.slice(1, -1).every(x => /^\d{1,9}$/.test(x))) return bad;
  const k = a[a.length - 1].replace(/O/g, "0").replace(/I/g, "1"),
    n = a.slice(1, -1).map(Number);
  if (a.length === 4) {
    const b = `${id}.${n[0]}.${n[1]}`;
    return scChk("B" + b, 3) === k ? mk("BILL", `${b}.${nm}.`) : bad;
  }
  if (a.length === 5) {
    const b = `${id}.${n[1]}.${n[0]}.${MY_ID}.${n[2]}`;
    return scChk("P" + b, 4) === k
      ? mk("PAY", `${b}.${nm}`)
      : { e: "Код не підходить: у ньому помилка або переказ призначено іншому гравцю." };
  }
  return bad;
}

// ===== src/js/screens/scan-result.js
let fxT = 0;
function useFx(ic, tx, sub) {
  if (simQuiet || !MED_IMG[ic]) return;
  $("useImg").src = MED_IMG[ic];
  $("useTx").textContent = tx;
  $("useSub").textContent = sub;
  $("useFx").hidden = false;
  clearTimeout(fxT);
  fxT = setTimeout(() => ($("useFx").hidden = true), 1800);
}
// результат скану — вікно поверх будь-якого екрана
function showRes(r) {
  $("resAg").hidden = !!r.msg;
  $("deadRes").textContent = S.dead ? r.e || "" : "";
  if (S.dead && r.e) return;
  const b = $("res");
  $("resBox").hidden = false;
  $("resCd").hidden = !r.cam;
  $("resBox").style.setProperty("--rc", r.e ? "#ff6a55" : "var(--ok)");
  $("resI").textContent = r.e ? "✕" : "✓";
  $("resI").hidden = !!(r.ic && MED_IMG[r.ic]);
  b.textContent = r.e || r.ok;
  if (r.ic && MED_IMG[r.ic]) {
    const im = new Image();
    im.src = MED_IMG[r.ic];
    b.prepend(im);
  }
}
let codeCb = null;
const codeOpen = () => {
  $("resBox").hidden = true;
  $("manual").value = $("codeErr").textContent = "";
  $("codeBox").hidden = false;
  $("manual").focus({ preventScroll: true });
};
$("go").onclick = () => {
  const v = shortOpen($("manual").value),
    f = codeCb || scanIn;
  if (!v) return;
  if (v.e) return ($("codeErr").textContent = v.e);
  camStop();
  f(v);
};
$("manual").addEventListener("keydown", e => {
  if (e.key === "Enter") $("go").click();
});
$("camM").onclick = $("resCd").onclick = codeOpen;
$("codeNo").onclick = () => {
  $("codeBox").hidden = true;
};
$("resOk").onclick = () => {
  $("resBox").hidden = true;
};
$("resAg").onclick = () => {
  $("resBox").hidden = true;
  scanLive(codeCb || (d => scanIn(d)));
};

// ===== src/js/screens/psi-fx.js
// ---------- псі-удар: крик контролера, вібрація й спалах на екрані ----------
let psiBuf = null,
  psiT = 0;
async function psiLoad() {
  if (psiBuf || !ac) return;
  try {
    psiBuf = await ac.decodeAudioData(await (await fetch(PSI_SND)).arrayBuffer());
  } catch {}
}
addEventListener("pointerdown", psiLoad);
function psiScream() {
  if (ac && ac.state === "running" && psiBuf) {
    const b = ac.createBufferSource();
    b.buffer = psiBuf;
    b.connect(ac.destination);
    b.start();
  } else new Audio(PSI_SND).play().catch(() => {});
}
function psiFx(dm) {
  if (simQuiet) return;
  psiScream();
  try {
    navigator.vibrate && navigator.vibrate([500, 120, 500]);
  } catch {}
  $("psiTx").textContent = "−" + Math.round(dm) + " % здоров'я";
  const b = $("psiFx");
  b.hidden = false;
  clearTimeout(psiT);
  psiT = setTimeout(() => (b.hidden = true), 2200);
}

// ===== src/js/link/camera.js
// ---- живий сканер камерою (фото з галереї не приймається) ----
// Спершу вбудований розпізнавач телефона, якщо він є; далі jsQR на зменшеному кадрі: так шум камери згладжується, а кадр обробляється за частки секунди.
let camStream = null,
  camTimer = 0,
  camCb = null,
  camDet = null;
try {
  if ("BarcodeDetector" in window)
    BarcodeDetector.getSupportedFormats()
      .then(f => {
        if (f.includes("qr_code")) camDet = new BarcodeDetector({ formats: ["qr_code"] });
      })
      .catch(() => {});
} catch {}
function camStop() {
  clearTimeout(camTimer);
  camTimer = 0;
  if (camStream) camStream.getTracks().forEach(t => t.stop());
  camStream = null;
  $("camVid").srcObject = null;
  $("camScan").hidden = true;
  $("codeBox").hidden = true;
  $("camL").hidden = true;
  $("camL").setAttribute("aria-pressed", "false");
}
const camOk = t => {
  const p = t.split("|");
  return p[0] !== "MARS" || p.length !== 4 || p[1] === "CMD" || p[3].length > 60 || sig(p[1] + p[2]) === p[3];
};
async function scanLive(cb) {
  camStop();
  $("resBox").hidden = true;
  camCb = codeCb = cb;
  $("camTx").textContent = "Наведи камеру на QR";
  $("camScan").hidden = false;
  try {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw 0;
    const me = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 } },
      audio: false,
    });
    if ($("camScan").hidden || camStream) {
      me.getTracks().forEach(t => t.stop());
      return;
    }
    camStream = me;
    {
      const tk = me.getVideoTracks()[0];
      $("camL").hidden = !(tk && tk.getCapabilities && tk.getCapabilities().torch);
    }
    const v = $("camVid");
    v.srcObject = camStream;
    await v.play();
    const c = document.createElement("canvas"),
      g = c.getContext("2d", { willReadFrequently: true });
    let n = 0,
      odd = 0;
    // три види кадру по черзі: центр, увесь кадр, центр ближче
    const js = () => {
      const W = v.videoWidth,
        H = v.videoHeight,
        m = Math.min(W, H),
        k = n++ % 3,
        sw = k === 1 ? W : m * (k ? 0.55 : 0.85),
        sh = k === 1 ? H : sw,
        z = Math.min(1, (k === 1 ? 640 : 460) / Math.max(sw, sh));
      c.width = Math.round(sw * z);
      c.height = Math.round(sh * z);
      g.imageSmoothingQuality = "high";
      g.drawImage(v, (W - sw) / 2, (H - sh) / 2, sw, sh, 0, 0, c.width, c.height);
      const q = window.jsQR && jsQR(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height, { inversionAttempts: "dontInvert" });
      return (q && q.data) || "";
    };
    const tick = async () => {
      if (camStream !== me) return;
      let t = "";
      if (v.videoWidth) {
        if (camDet) {
          try {
            const r = await camDet.detect(v);
            t = (r[0] && r[0].rawValue) || "";
          } catch {
            camDet = null;
          }
          if (t && !camOk(t) && ++odd < 12) t = "";
        }
        if (!t) t = js();
      }
      if (camStream !== me) return;
      if (!t) {
        camTimer = setTimeout(tick, 50);
        return;
      }
      const f = camCb;
      camStop();
      try {
        navigator.vibrate && navigator.vibrate(60);
      } catch {}
      f && f(t);
    };
    tick();
  } catch {
    camStop();
    camCb = null;
    showRes({
      e: "Камера недоступна. Дозволь доступ до камери в налаштуваннях браузера й відкрий КПК через захищене з'єднання (https).",
      cam: true,
    });
  }
}
$("camL").onclick = async () => {
  const tk = camStream && camStream.getVideoTracks()[0],
    on = $("camL").getAttribute("aria-pressed") !== "true";
  if (!tk) return;
  try {
    await tk.applyConstraints({ advanced: [{ torch: on }] });
    $("camL").setAttribute("aria-pressed", String(on));
  } catch {
    $("camL").hidden = true;
  }
};
$("camX").onclick = () => {
  camStop();
  camCb = null;
};
$("reScan").onclick = () => scanLive(d => scanIn(d));
$("dNet").onclick = async () => {
  $("dNetSt").textContent = navigator.onLine ? "Перевіряю…" : "Немає інтернету";
  if (!navigator.onLine) return;
  await netSync();
  $("dNetSt").textContent = S.dead ? "Команд поки немає. КПК перевіряє сам кожні 30 с." : "Команду отримано";
};
let dIdKey = "";
$("dScan").onclick = () => scanLive(d => scanIn(d));

// ===== src/js/link/qr.js
// ---------- QR-зображення ----------
function qrInto(el, text) {
  if (!window.qrcode) {
    el.textContent = text;
    return;
  }
  const q = qrcode(0, "M");
  q.addData(text);
  q.make();
  el.innerHTML = q.createImgTag(4, 0);
}
const idCode = () => mk("ID", `${MY_ID}.${csName()}~${Math.max(0, FACS.indexOf(S.faction))}`),
  idName = t => String(t).replace(/~\d$/, ""); // у кінці ID-коду — номер фракції, щоб лідер бачив, чи це свій

// ===== src/js/screens/trader-cash.js
// ---------- торговець ----------
const tmsg = (ok, err) => {
  $("tOk").textContent = ok || "";
  $("tErr").textContent = err || "";
};
$("pay").onclick = () => {
  const a = Math.floor(+$("kAmt").value);
  if (!(a > 0)) return tmsg("Вкажи суму");
  if (S.bal < a) return tmsg(`У касі лише ${S.bal} ₴`);
  S.bal -= a;
  hist(-a, "Знято з каси");
  tmsg(`Знято ${a} ₴`);
  save();
  draw();
};
$("credit").onclick = () => {
  const a = Math.floor(+$("kAmt").value);
  if (!(a > 0)) return tmsg("Вкажи суму");
  S.bal += a;
  hist(a, "Поповнення каси");
  tmsg(`Поповнено на ${a} ₴`);
  save();
  draw();
};

// ===== src/js/link/history.js
// ---------- пам'ять датчика (прошивка 0.7+) ----------
// Датчик щосекунди записує зону. Після сну телефона КПК забирає запис і проживає пропущений час секунда за секундою.
// Коди зон ті самі, що у firmware/mars_sensor/zlog.h
const HIST_Z = ["clear", "radWeak", "radMid", "radStrong", "anomWeak", "anomMid", "anomNear", "shelter"];
const histPlace = z => HIST_Z[z] || (SENS_FAC[z - 8] ? "base:" + SENS_FAC[z - 8] : "clear");
let histCh = null;
// запити до датчика йдуть по одному: Bluetooth у браузері не вміє двох одночасно
let gattLast = Promise.resolve();
const gattQ = f => {
  const p = gattLast.then(f);
  gattLast = p.catch(() => {});
  return p;
};
// останні sec секунд: [[код, секунд], …] від найдавнішого; null — не вдалося
async function histAsk(sec) {
  const out = [];
  try {
    for (let k = 0; k < 400; k++) {
      const t = await gattQ(async () => {
        await sensCfgCh.writeValue(new TextEncoder().encode(`H|${sec}|${k}`));
        return new TextDecoder().decode(await histCh.readValue());
      });
      const [n, more, body] = t.split("|");
      if (+n !== k || body === undefined) return null;
      body
        .split(";")
        .filter(Boolean)
        .forEach(x => out.push(x.split(":").map(Number)));
      if (more !== "1") return out;
    }
  } catch {}
  return null;
}
// програти запис: end — ігровий час, на який його знято, p — зона, у якій телефон заснув
function histApply(h, end, p) {
  const gap = end - S.t,
    d0 = S.dead;
  if (gap <= 0) return;
  let extra = h.reduce((a, x) => a + x[1], 0) - gap;
  // датчик увімкнули пізніше, ніж телефон заснув: за невідому частину діє старе правило — до 60 с у попередній зоні
  if (extra < 0) {
    const un = -extra,
      n = /^(anom|rad|base)/.test(p) ? Math.min(un, 60) : p === "shelter" ? un : 0,
      f = h.length ? histPlace(h[0][0] & 15) : "clear";
    gapSafe = f === "shelter" || isBase(f);
    try {
      gapSteps(n, p);
      gapSteps(un - n, "clear");
    } finally {
      gapSafe = false;
    }
    extra = 0;
  }
  let prev = p;
  for (const [z, len] of h) {
    const n = len - Math.min(len, extra),
      pl = histPlace(z & 15);
    extra -= len - n;
    if (!n) continue;
    if (pl.startsWith("anom") && !prev.startsWith("anom")) S.st.anomIn++;
    prev = pl;
    // помер уві сні — далі лише йде час: реанімація й відродження чекають, доки гравець це побачить
    for (let i = 0; i < n; i++) gapSteps(1, S.dead && !d0 ? "clear" : pl);
    if (z & 128 && !S.dead && S.prof.reg && pl !== "shelter" && !isBase(pl)) psiHit();
  }
  if (S.dead && !d0) S.deadAt = S.t;
}

// ===== src/js/link/sensor.js
// ---------- датчик по Bluetooth ----------
const SENS_SVC = "4d415253-0001-4000-8000-00805f9b34fb",
  SENS_CH = "4d415253-0002-4000-8000-00805f9b34fb",
  SENS_CFG = "4d415253-0003-4000-8000-00805f9b34fb",
  SENS_HIST = "4d415253-0004-4000-8000-00805f9b34fb"; // пам'ять зон, є з прошивки 0.7
let sensCfgCh = null,
  sensPushBusy = false,
  sensPushAgain = false;
const sensWrite = v => gattQ(() => sensCfgCh.writeValue(v));
// передаємо датчику пороги зон і розклад викидів: пищалка працює сама, навіть коли телефон сів
async function sensPush() {
  if (!sensCfgCh) return;
  if (sensPushBusy) {
    sensPushAgain = true;
    return;
  }
  sensPushBusy = true;
  try {
    const T = TH(),
      o = +S.sensOff || 0,
      enc = x => new TextEncoder().encode(x);
    await sensWrite(enc("C|" + [T.aW, T.aM, T.aN, T.rW, T.rM, T.rS, T.bs].map(v => Math.round(v + o)).join("|")));
    const d = new Date(),
      ns = d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds(),
      it = [];
    ((S.cfg && S.cfg.emis) || [])
      .filter(m => m.c !== undefined)
      .forEach(m => {
        let st = m.c * 60 - ns;
        if (st + m.on < 0) st += 86400;
        if (st <= 3600 * 3) it.push(st + "," + m.on);
      });
    await sensWrite(enc("E|" + it.slice(0, 8).join(";")));
  } catch {}
  sensPushBusy = false;
  if (sensPushAgain) {
    sensPushAgain = false;
    setTimeout(sensPush, 300);
  }
}
setInterval(sensPush, 60000);
const BKIND = { A: "Аномалія", R: "Радіація", B: "База", S: "Укриття", P: "Контролер" };
let sensDev = null,
  sensCh = null,
  sensLast = "",
  sensWant = false,
  sensTry = 0;
function sensUi(st, hint) {
  if (hint !== undefined) $("sHint").textContent = hint;
  const bt = sensWant ? "Відключити датчик" : "Під'єднати датчик";
  detBtn(bt);
  $("regSensBtn").textContent = bt;
  $("regSensSt").textContent = st + (hint ? ". " + hint : "");
  try {
    draw();
  } catch {}
}
function sensMsg(txt) {
  sensLast = txt;
  const p = txt.split("|");
  if (cur === "find") fIn(p);
  if (p[0] === "P") {
    // хвиля контролера приходить окремо від зони й саму зону не змінює
    if (!S.sim) {
      gameTick();
      if (!gapW) psiWave(p[2]); // хвилі, що були до пробудження, прийдуть із пам'яті датчика
    }
    return;
  }
  // у фоні таймери сплять, а датчик пише далі: час до цієї миті дораховуємо зі старою зоною
  if (!S.sim) {
    const nk = cur === "find" ? "clear" : sensPlace(p);
    gameTick(nk);
    if (nk === "clear" && sensSeen && Date.now() - sensSeen > SENS_OUT) sensSet("clear");
  }
  sensApply(p);
  if (p.length === 4 && BKIND[p[0]]) detSet(+p[3], BKIND[p[0]]);
  else detSet(null);
  detSrc(p.length === 4 && BKIND[p[0]] ? BKIND[p[0]] + " · рівень " + p[1] + " · №" + p[2] : "");
}
const SENS_FAC = ["Вільні", "Бандити", "Долг", "Воля", "МСОП"];
let sensSeen = 0;
const SENS_OUT = 2000; // мс без сигналу маячка, після яких гравець уже поза зоною
function sensPlace(p) {
  if (p.length !== 4 || !BKIND[p[0]]) return "clear";
  const r = +p[3] - (+S.sensOff || 0),
    l = +p[1],
    T = TH();
  if (p[0] === "A") return r >= T.aN ? "anomNear" : r >= T.aM ? "anomMid" : r >= T.aW ? "anomWeak" : "clear";
  if (p[0] === "R") return r >= T.rS ? "radStrong" : r >= T.rM ? "radMid" : r >= T.rW ? "radWeak" : "clear";
  if (p[0] === "B") return r >= T.bs && SENS_FAC[l - 1] ? "base:" + SENS_FAC[l - 1] : "clear";
  if (p[0] === "S") return r >= T.bs ? "shelter" : "clear";
  return "clear";
}
// центр плями: лічильник Гейгера «зашкалює»
const radCore = () => S.place === "radStrong";
function sensSet(k) {
  if (S.place === k) return;
  if (k.startsWith("anom") && !S.place.startsWith("anom")) S.st.anomIn++;
  S.place = k;
  draw();
  save();
}
let sensNear = 0;
function sensApply(p) {
  let k = cur === "find" && !S.sim ? "clear" : sensPlace(p); // шукаючи маячки, організатор не отримує шкоди
  if (k === "anomNear") {
    if (++sensNear < 2) k = "anomMid";
  } else sensNear = 0;
  if (k !== "clear") {
    sensSeen = Date.now();
    sensSet(k);
  } else if (p.length === 4) {
    sensSeen = Date.now();
    sensSet("clear");
  }
}
setInterval(() => {
  if (sensSeen && Date.now() - sensSeen > SENS_OUT && S.place !== "clear") {
    if (!S.sim) gameTick();
    detSet(null);
    sensSet("clear");
  }
}, 250);
async function sensConnect(auto) {
  auto = auto === true;
  if (!btOk()) return sensUi("Не підтримується", "Потрібен Chrome на Android. На iPhone — браузер Bluefy.");
  sensWant = true;
  sensUi("Пошук датчика…", "Увімкни Bluetooth і геолокацію на телефоні.");
  try {
    if (!sensDev) {
      let d = null;
      if (navigator.bluetooth.getDevices) {
        try {
          d = (await navigator.bluetooth.getDevices()).find(x => /^MARS-/.test(x.name || "")) || null;
        } catch {}
      }
      if (d) sensDev = d;
      else if (auto) throw { name: "AutoNone" };
      else sensDev = await navigator.bluetooth.requestDevice({ filters: [{ namePrefix: "MARS-" }], optionalServices: [SENS_SVC] });
      sensDev.addEventListener("gattserverdisconnected", sensDrop);
      if (d && sensDev.watchAdvertisements) {
        sensUi("Шукаю датчик поруч…", "");
        await new Promise(res => {
          const ac = new AbortController(),
            t = setTimeout(() => {
              ac.abort();
              res();
            }, 9000);
          sensDev.addEventListener(
            "advertisementreceived",
            () => {
              clearTimeout(t);
              ac.abort();
              res();
            },
            { once: true },
          );
          sensDev.watchAdvertisements({ signal: ac.signal }).catch(() => {
            clearTimeout(t);
            res();
          });
        });
      }
    }
    sensUi("Підключення…");
    const srv = await sensDev.gatt.connect(),
      svc = await srv.getPrimaryService(SENS_SVC);
    sensCh = await svc.getCharacteristic(SENS_CH);
    try {
      sensCfgCh = await svc.getCharacteristic(SENS_CFG);
    } catch {
      sensCfgCh = null;
    }
    try {
      histCh = await svc.getCharacteristic(SENS_HIST);
    } catch {
      histCh = null;
    }
    S.sensHist = !!histCh;
    sensCh.addEventListener("characteristicvaluechanged", e => {
      if (!S.sim) sensMsg(new TextDecoder().decode(e.target.value));
    });
    await gattQ(() => sensCh.startNotifications());
    {
      const v0 = new TextDecoder().decode(await gattQ(() => sensCh.readValue()));
      if (!S.sim) sensMsg(v0);
    }
    sensTry = 0;
    sensSeen = Date.now();
    sensUi("На зв'язку: " + sensDev.name, "");
    S.sensAuto = true;
    save();
    sensPush();
  } catch (e) {
    sensWant = false;
    sensDev = null;
    if (auto && e && e.name === "AutoNone")
      return sensUi(
        "Не підключено",
        navigator.bluetooth.getDevices
          ? "Натисни «Під'єднати датчик» один раз — далі КПК підключатиметься сам."
          : "Цей браузер не вміє підключатись сам: натискай «Під'єднати датчик» після оновлення сторінки.",
      );
    if (auto || S.sensAuto) {
      sensUi("Датчик не знайдено, пробую ще…", "");
      setTimeout(() => {
        if (!sensWant && S.sensAuto) sensConnect(true);
      }, 6000);
      return;
    }
    sensUi(
      "Не вдалося підключитись",
      e && e.name === "NotFoundError" ? "Датчик не обрано або не знайдено." : String((e && e.message) || e),
    );
  }
}
function sensDrop() {
  if (!S.sim) gameTick();
  sensCfgCh = null;
  histCh = null;
  detSet(null);
  sensSeen = 0;
  sensSet("clear");
  detSrc("");
  if (sensWant && sensTry < 5) {
    sensTry++;
    sensUi("Втрачено зв'язок, повтор " + sensTry + "…");
    setTimeout(() => sensConnect(), 2000);
  } else {
    sensWant = false;
    sensUi("Не підключено");
    if (S.sensAuto)
      setTimeout(() => {
        if (!sensWant && S.sensAuto) sensConnect(true);
      }, 6000);
  }
}
function sensOff() {
  S.sensAuto = false;
  save();
  detSet(null);
  sensWant = false;
  sensSeen = 0;
  sensSet("clear");
  detSrc("");
  try {
    sensDev && sensDev.gatt.connected && sensDev.gatt.disconnect();
  } catch {}
  sensDev = null;
  sensUi("Не підключено", "");
}
if (typeof S.sensOff !== "number") S.sensOff = -17;
S.sensOff = Math.max(-35, Math.min(-17, S.sensOff));
// чутливість: КПК зсуває пороги, а за 0,6 с передає їх датчику
let sensOffT = 0;
function setSensOff(v) {
  v = Math.round(Math.max(-35, Math.min(-17, v)));
  if (v === S.sensOff) return;
  S.sensOff = v;
  knobShow(v);
  save();
  clearTimeout(sensOffT);
  sensOffT = setTimeout(sensPush, 600);
  if (sensLast) sensApply(sensLast.split("|"));
}
$("sConn").onclick = $("dbtn").onclick = $("regSensBtn").onclick = () => (sensWant ? sensOff() : sensConnect());
$("dbtn").addEventListener("keydown", e => {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    $("dbtn").onclick();
  }
});
function detBtn(t) {
  const c = sensWant ? "#4cff2e" : "#ff3d2a";
  $("sConn").textContent = t;
  $("dbt").textContent = t.toUpperCase();
  $("dbl").setAttribute("fill", c);
  $("dblg").setAttribute("fill", c);
}
$("sensWarn").onclick = () => {
  if (S.sim) return tab("sim");
  sensTap();
};

// ===== src/js/link/keep-alive.js
// тримати КПК живим, коли він згорнутий: доки датчик під'єднано, грає нечутний звук (40 Гц, −55 дБ), і Android не присипляє сторінку
let kaEl = null;
function kaWav() {
  const r = 8000,
    n = r * 10,
    b = new DataView(new ArrayBuffer(44 + n * 2)),
    w = (o, t) => [...t].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0)));
  w(0, "RIFF");
  b.setUint32(4, 36 + n * 2, true);
  w(8, "WAVEfmt ");
  b.setUint32(16, 16, true);
  b.setUint16(20, 1, true);
  b.setUint16(22, 1, true);
  b.setUint32(24, r, true);
  b.setUint32(28, r * 2, true);
  b.setUint16(32, 2, true);
  b.setUint16(34, 16, true);
  w(36, "data");
  b.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) b.setInt16(44 + i * 2, Math.round(60 * Math.sin((2 * Math.PI * 40 * i) / r)), true);
  return URL.createObjectURL(new Blob([b], { type: "audio/wav" }));
}
function kaSync() {
  const on = sensWant && !S.sim;
  if (!on) {
    if (kaEl && !kaEl.paused) kaEl.pause();
    return;
  }
  if (!kaEl) {
    kaEl = new Audio(kaWav());
    kaEl.loop = true;
  }
  if (!kaEl.paused) return;
  kaEl
    .play()
    .then(() => {
      try {
        const m = navigator.mediaSession;
        m.metadata = new MediaMetadata({ title: "КПК працює", artist: "Рахує здоров'я й радіацію" });
        ["play", "pause", "stop"].forEach(a => {
          try {
            m.setActionHandler(a, () => kaEl.play().catch(() => {}));
          } catch {}
        });
      } catch {}
    })
    .catch(() => {});
}
document.addEventListener("pointerdown", kaSync, { passive: true });
setInterval(kaSync, 5000);
document.addEventListener("visibilitychange", () => {
  if (!S.sim && !document.hidden) {
    gameTick();
    draw();
  }
  kaSync();
});
// після перезавантаження сторінки — підключитись до раніше обраного датчика самостійно
setTimeout(() => {
  if (S.sensAuto && !sensWant && navigator.bluetooth) sensConnect(true);
}, 1500);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && S.sensAuto && !sensWant && !(sensDev && sensDev.gatt && sensDev.gatt.connected) && navigator.bluetooth)
    sensConnect(true);
});

// ===== src/js/link/signed-commands.js
// ---------- керування грою: цифрові підписи організатора (ECDSA P-256) ----------
const ORG_PUB = {
  kty: "EC",
  crv: "P-256",
  x: "hON_2zYLT-mZ9qdQZ3wjHyVJY07Wm2vMDCdMNFhFWss",
  y: "ZvTNmhJB4suKCw8_EGw4gTciqbaSoNK5fGwpNHdcxbE",
};
const B64 = {
  e: u =>
    btoa(String.fromCharCode(...u))
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, ""),
  d: s => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0)),
};
const ORGK = "kpk-org-key",
  ECP = { name: "ECDSA", namedCurve: "P-256" },
  ECS = { name: "ECDSA", hash: "SHA-256" };
const ORG_ENC = {
  s: "v5v5HTlnOCfLgUCbAtqCkA",
  v: "FJPlGwjSwURl39XU",
  i: 600000,
  c: "cja7d09aCqCDBhfY5P3YEW7qs_nLAMekFrS5Vr71ADYOjliVx3Pc9k3oc3Xz1N33LIXw23rB1RPc_iWlbyRQs2CpMvp_7ihnen0l3ksZIe_PQ0IYS5nDhBb7SaBf_QoSXwYtfa212N1Yt_RdSnqwijatm0C5Jo1lJnA_8VU_gy6T0ibn0gRVZTJRZMZBLen8Y8lf3zCnuIP4er9naQW7IxvoBMeQuledqJQiEL-SFsJVHa0-jCLE1PztcpCuUJX-",
};
const orgKeyJwk = () => {
  try {
    return JSON.parse(localStorage.getItem(ORGK));
  } catch {
    return null;
  }
};
const isOrg = () => !!orgKeyJwk();
async function cmdMake(obj) {
  const k = await crypto.subtle.importKey("jwk", orgKeyJwk(), ECP, false, ["sign"]),
    p = B64.e(new TextEncoder().encode(JSON.stringify(obj)));
  return `MARS|CMD|${p}|${B64.e(new Uint8Array(await crypto.subtle.sign(ECS, k, new TextEncoder().encode(p))))}`;
}
async function cmdOpen(raw) {
  const p = raw.split("|");
  if (p.length !== 4 || p[1] !== "CMD") return null;
  try {
    const k = await crypto.subtle.importKey("jwk", ORG_PUB, ECP, false, ["verify"]);
    return (await crypto.subtle.verify(ECS, k, B64.d(p[3]), new TextEncoder().encode(p[2])))
      ? JSON.parse(new TextDecoder().decode(B64.d(p[2])))
      : false;
  } catch {
    return null;
  }
}
async function orgLogin(pw) {
  try {
    const km = await crypto.subtle.importKey("raw", new TextEncoder().encode(pw.trim()), "PBKDF2", false, ["deriveKey"]);
    const k = await crypto.subtle.deriveKey(
      { name: "PBKDF2", salt: B64.d(ORG_ENC.s), iterations: ORG_ENC.i, hash: "SHA-256" },
      km,
      { name: "AES-GCM", length: 256 },
      false,
      ["decrypt"],
    );
    const txt = new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: B64.d(ORG_ENC.v) }, k, B64.d(ORG_ENC.c)));
    return await orgKeyImport(txt);
  } catch {
    return "Неправильний пароль";
  }
}
async function orgKeyImport(txt) {
  let j;
  try {
    j = JSON.parse(txt.trim());
  } catch {
    return "Це не ключ: має бути текст у фігурних дужках";
  }
  try {
    const sk = await crypto.subtle.importKey("jwk", j, ECP, false, ["sign"]),
      vk = await crypto.subtle.importKey("jwk", ORG_PUB, ECP, false, ["verify"]),
      d = new TextEncoder().encode("test");
    if (!(await crypto.subtle.verify(ECS, vk, await crypto.subtle.sign(ECS, sk, d), d))) return "Ключ не підходить до цієї гри";
  } catch {
    return "Ключ пошкоджено або не підходить";
  }
  localStorage.setItem(ORGK, JSON.stringify({ kty: j.kty, crv: j.crv, x: j.x, y: j.y, d: j.d }));
  return "";
}
async function scanIn(raw) {
  raw = String(raw).trim();
  if (/^MARS\|CMD\|/.test(raw)) {
    const c = await cmdOpen(raw);
    showRes(
      c
        ? useCmd(c)
        : { e: c === false ? "ПІДРОБКА: підпис організатора не збігається" : "Не вдалося перевірити код (потрібен захищений адрес https)" },
    );
    return;
  }
  const q = raw.split("|");
  if (S.dead && !(q[0] === "MARS" && (q[1] === "MED75" || q[1] === "SCI")))
    return showRes({
      e: canReanim()
        ? "Тебе піднімуть лише синя або жовта аптечка чи команда організатора"
        : "Мертвий може сканувати лише команди організатора. Відродишся на своїй базі.",
    });
  if (q[0] === "MARS" && q.length === 4) {
    if (q[1] === "ID" || q[1] === "BILL") {
      const r = payRead(q);
      if (r.e || S.dead) {
        return showRes(r.e ? r : { e: "Мертві не платять" });
      }
      return payOpen(r);
    }
    if (PRN.includes(q[1]) || q[3].length > 60) {
      const v = await prnOpen(q);
      if (!v)
        return showRes({
          e:
            v === null ? "Код без підпису організатора. Діють лише надруковані картки гри." : "ПІДРОБКА: підпис організатора не збігається",
        });
      if (/(^|-)TEST/.test(q[2]))
        return showRes({ ic: q[1], ok: `Пробна картка: ${KINDS[q[1]]}\nКод читається, підпис справжній. На гру не впливає.` });
      return showRes(prnUse(q[1], q[2]));
    }
  }
  showRes(useCode(raw));
}
// друковані картки: MARS|вид|номер|підпис організатора (ECDSA). Перевіряється без інтернету, підробити без ключа не можна.
const PRN = ["MED50", "MED75", "SCI", "ANTI", "VODKA", "ANABIO", "SUIT", "LEAD"];
async function prnOpen(p) {
  if (p.length !== 4 || p[3].length < 60) return null;
  try {
    const k = await crypto.subtle.importKey("jwk", ORG_PUB, ECP, false, ["verify"]);
    return await crypto.subtle.verify(ECS, k, B64.d(p[3]), new TextEncoder().encode(p.slice(0, 3).join("|")));
  } catch {
    return false;
  }
}
// постійна картка торговця (номер T1-PERM): діє в усіх гравців скільки завгодно разів; пауза 10 с лише від випадкового подвійного сканування
const permAt = {};
function prnUse(kind, id) {
  if (!/-PERM$/.test(id)) return useCode(mk(kind, id));
  const k = kind + id,
    w = 10000 - (Date.now() - (permAt[k] || -1e9));
  if (w > 0) return { e: `Щойно використано. Ще раз можна за ${Math.ceil(w / 1000)} с` };
  const r = useCode(mk(kind, id + "-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)));
  if (!r.e) permAt[k] = Date.now();
  return r;
}
async function prnSign(kind, id) {
  const k = await crypto.subtle.importKey("jwk", orgKeyJwk(), ECP, false, ["sign"]),
    b = `MARS|${kind}|${id}`;
  return b + "|" + B64.e(new Uint8Array(await crypto.subtle.sign(ECS, k, new TextEncoder().encode(b))));
}

// ===== src/js/mechanics/commands.js
// ---------- стан гри ----------
// час викиду задається годинником доби (14:30), зараховується від старту гри; на паузі годинник стоїть
const emAt = m => {
  if (m.c === undefined) return m.at;
  const g = S.game;
  if (!g || !g.a) return m.c * 60;
  const d = new Date(g.a * 1000);
  let s = m.c * 60 - (d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds());
  if (s < 0) s += 86400;
  return s;
};
const clk = c => String(Math.floor(c / 60)).padStart(2, "0") + ":" + String(c % 60).padStart(2, "0");
const nowS = () => Math.floor(Date.now() / 1000);
const gtime = () => {
  const g = S.game;
  if (!g || g.st === "wait" || !g.a) return 0;
  return Math.max(0, (g.st === "run" ? nowS() : g.q) - g.a - g.p);
};
function achGive(id) {
  const a = ACH.find(x => x.id === id);
  if (!a) return { e: "Невідоме досягнення" };
  if (S.ach[a.id]) return { e: "Це досягнення в тебе вже є" };
  S.ach[a.id] = hhmm();
  toastQ.push(a);
  mark("ach");
  tqAdd("ach", { name: a.n + " (від організатора)", perk: a.p });
  return { ok: "Досягнення від організатора: «" + a.n + "»" };
}
// QR досягнення: отримає кожен, хто відсканує, поки код діє (c.e — до якого часу, с)
function achQr(c) {
  if (!(c.e > nowS())) return { e: "Код застарів: він діє 10 хвилин. Попроси організатора показати новий і перевір час на телефоні" };
  const r = achGive(c.x);
  if (r.e) return r;
  log(r.ok);
  findTone();
  save();
  draw();
  return r;
}
function useCmd(c) {
  if (c.t === "A") return achQr(c);
  if (c.t === "G") return { e: "Команди старту й паузи більше не використовуються: викиди йдуть за годинником" };
  if (c.t === "H") {
    if (c.i !== MY_ID) return { e: "Цей код виданий іншому гравцю" };
    const key = "CMD:" + c.n;
    if (S.used.includes(key)) return { e: "Цей код уже використано" };
    let m = "";
    if (c.w === "heal") {
      if (S.dead) return { e: "Ти загинув: потрібне воскресіння" };
      S.hp = 100;
      S.rad = 0;
      m = "Організатор вилікував тебе: здоров'я 100 %, радіація 0 %";
    } else if (c.w === "rev") {
      if (!S.dead) return { e: "Ти живий — воскресіння не потрібне" };
      S.dead = false;
      S.zombie = false;
      S.hp = 100;
      S.rad = 0;
      S.revive = 0;
      S.reviveStart = 0;
      m = "Організатор воскресив тебе";
    } else if (c.w === "ach") {
      const r = achGive(c.x);
      if (r.e) return r;
      m = r.ok;
    } else return { e: "Невідома команда" };
    S.used.push(key);
    log(m);
    findTone();
    save();
    draw();
    return { ok: m };
  }
  if (c.t === "M") {
    const r = mapTake(c);
    if (r === "bad") return { e: "Мапу пошкоджено" };
    if (r === "old") return { ok: "У тебе вже ця або новіша мапа" };
    log("Мапу полігону оновлено");
    return { ok: `Мапу завантажено: будинків ${S.map.b.length}, міток ${S.map.k.length}` };
  }
  if (c.t === "R") {
    const key = "CMD:" + c.n;
    if (S.used.includes(key)) return { e: "Цей код уже використано на цьому телефоні" };
    let m;
    if (c.r === "lead") {
      const f = FACS[+c.f];
      if (!f || f === "Вільні") return { e: "Невідома фракція" };
      S.faction = f;
      S.leader = f;
      S.deputy = "";
      const ks = ksInit(f, Math.floor(+c.k) || 0);
      m =
        "Ти — лідер фракції " +
        f +
        (f === "МСОП" ? " і торговець\nВнизу з'явилися вкладки «Фракція» й «Торгівля»" : "\nВнизу з'явилася вкладка «Фракція»") +
        (ks ? `\n${ksName(f)}: ${ks} ₴` : "");
    } else if (c.r === "trader") {
      S.trader = true;
      m = "Ти — торговець. Твоя вкладка «Торгівля» унизу екрана";
      cart = [];
      drawPrice();
      drawGoods();
    } else if (c.r === "plain") {
      S.leader = "";
      S.deputy = "";
      S.trader = false;
      m = "Ти знову звичайний гравець";
    } else return { e: "Невідома роль" };
    S.used.push(key);
    log(m.split("\n")[0]);
    findTone();
    save();
    draw();
    if (c.r === "lead") {
      tab("lead");
      const j = $("joinCard");
      j.hidden = false;
      j.style.borderLeftColor = "var(--ok)";
      j.innerHTML = `<b style="font:500 18px var(--fh, Oswald),sans-serif;color:var(--ok)">✓ Ти лідер фракції ${esc(S.leader)}</b><div class="note">Тепер можеш приймати новачків, роздавати мапу й завданняи. Цей екран завжди є внизу, у вкладці «Фракція».${S.leader === "МСОП" ? " Ти ще й торговець: поруч є вкладка «Торгівля»." : ""}</div>`;
    }
    if (c.r === "trader") {
      trTab("sell");
      tab("trade");
    }
    return { ok: m };
  }
  return { e: "Невідома команда" };
}

// ===== src/js/screens/game.js
// ---------- налаштування гри (розклад викидів, пороги датчика) ----------
const TH_DEF = { aW: -72, aM: -55, aN: -42, rW: -72, rM: -60, rS: -48, bs: -65 };
const TH_LBL = {
  aW: "Аномалія слабка",
  aM: "Аномалія середня",
  aN: "Аномалія впритул",
  rW: "Радіація слабка",
  rM: "Радіація середня",
  rS: "Радіація: центр плями",
  bs: "База й укриття",
};
const TH = () => Object.assign({}, TH_DEF, (S.cfg && S.cfg.th) || {});
async function cfgFetch() {
  if (!navigator.onLine) return;
  try {
    const r = await (await fetch(`${TABLE_URL}?cfg=1&game=${encodeURIComponent(GAME)}`)).json();
    if (r.ok && r.cfg && (!S.cfg || (r.cfg.v || 0) > (S.cfg.v || 0))) {
      S.cfg = r.cfg;
      save();
      draw();
      sensPush();
    }
  } catch {}
}
setTimeout(cfgFetch, 2500);
setInterval(cfgFetch, STAT_MS);

let gCfg = null;
function gRender() {
  gCfg = JSON.parse(JSON.stringify(S.cfg || { emis: [], th: {} }));
  gCfg.emis = gCfg.emis || [];
  gCfg.th = gCfg.th || {};
  $("gEm").innerHTML = gCfg.emis.length
    ? gCfg.emis
        .map(
          (m, i) =>
            `<div class="emr"><div><label>Викид о (година:хвилина)</label><input class="f" type="time" data-ei="${i}" data-ef="c" value="${clk(m.c !== undefined ? m.c : 720 + Math.round(m.at / 60))}"></div><div><label>Триває, хв</label><input class="f" type="number" min="1" step="1" data-ei="${i}" data-ef="on" value="${Math.round(m.on / 60)}"></div><button class="btn" data-edel="${i}" style="min-height:44px">×</button></div>`,
        )
        .join("")
    : '<div class="note">Викидів поки немає.</div>';
  const th = Object.assign({}, TH_DEF, gCfg.th);
  $("gTh").innerHTML = Object.keys(TH_DEF)
    .map(k => `<div><label>${TH_LBL[k]}</label><input class="f" type="number" step="1" data-th="${k}" value="${th[k]}"></div>`)
    .join("");
  achQrList();
  $("gRoles").innerHTML = ROLES.map(
    (r, i) =>
      `<div class="emr" style="grid-template-columns:1fr auto auto"><div style="align-self:center">${r.n}</div><button class="btn" data-rcopy="${i}" style="min-height:40px">Копіювати</button><button class="btn" data-rqr="${i}" style="min-height:40px">QR</button></div>`,
  ).join("");
  ksCfgDraw();
  drawGame();
}
function gRead() {
  document.querySelectorAll("[data-ei]").forEach(i => {
    const m = gCfg.emis[+i.dataset.ei];
    if (!m) return;
    if (i.dataset.ef === "c") {
      const [hh, mm] = (i.value || "12:00").split(":");
      m.c = +hh * 60 + +mm;
      delete m.at;
    } else m.on = Math.max(1, Math.round(+i.value || 1)) * 60;
  });
  document.querySelectorAll("input[data-th]").forEach(i => {
    gCfg.th[i.dataset.th] = Math.round(+i.value);
  });
}
$("gEm").onclick = e => {
  const b = e.target.closest("[data-edel]");
  if (!b) return;
  gRead();
  gCfg.emis.splice(+b.dataset.edel, 1);
  const keep = gCfg;
  gRenderKeep(keep);
  gAuto();
};
function gRenderKeep(c) {
  const s = S.cfg;
  S.cfg = c;
  gRender();
  S.cfg = s;
}
$("gEmAdd").onclick = () => {
  gRead();
  const last = gCfg.emis.length ? Math.max(...gCfg.emis.map(m => m.c || 0)) : 690;
  gCfg.emis.push({ c: Math.min(1439, last + 30), on: 600 });
  gRenderKeep(gCfg);
  gAuto();
};
function gAuto() {
  gRead();
  gCfg.gid = GAME;
  gCfg.v = Date.now();
  S.cfg = JSON.parse(JSON.stringify(gCfg));
  S.emiDone = {};
  save();
  drawGame();
  sensPush();
  $("gPubMsg").textContent = "Збережено на цьому КПК. Не забудь «Опублікувати гравцям».";
}
$("gEm").onchange = gAuto;
$("gTh").onchange = gAuto;
function gSaveCfg() {
  gRead();
  gCfg.emis.sort((a, b) => (a.c || 0) - (b.c || 0));
  gCfg.gid = GAME;
  gCfg.v = Date.now();
  S.cfg = JSON.parse(JSON.stringify(gCfg));
  S.emiDone = {};
  save();
  draw();
  gRender();
  sensPush();
}
$("gSave").onclick = () => {
  gSaveCfg();
  $("gPubMsg").textContent = "Збережено на цьому КПК. Щоб гравці отримали розклад і пороги, натисни «Опублікувати гравцям».";
};
$("gPub").onclick = async () => {
  gSaveCfg();
  const m = $("gPubMsg"),
    key = GAME_KEY;
  if (!navigator.onLine) return (m.textContent = "Немає інтернету. Збережено лише тут, опублікуй, коли з'явиться зв'язок.");
  m.textContent = "Публікую…";
  try {
    const cfg = S.cfg,
      game = GAME,
      sig = await hmac16(key, "cfg:" + game + "|" + JSON.stringify(cfg));
    await fetch(TABLE_URL, { method: "POST", body: JSON.stringify({ cfg, game, sig }) });
    const r = await (await fetch(`${TABLE_URL}?cfg=1&game=${encodeURIComponent(game)}&t=${Date.now()}`)).json();
    m.textContent =
      r.ok && r.cfg && r.cfg.v === cfg.v
        ? ((S.pubV = cfg.v),
          save(),
          drawGame(),
          "Опубліковано. Гравці отримають при наступному завантаженні матеріалів або коли відкриють КПК з інтернетом.")
        : "Не підтвердилось: у таблиці стара версія. Перевір, що скрипт Google оновлено (див. інструкцію) і ключ гри правильний.";
  } catch {
    m.textContent = "Не вдалося зв'язатися зі скриптом Google.";
  }
};

function drawGame() {
  acqTick();
  const org = isOrg();
  $("navGame").hidden = !org;
  {
    const sl =
      org && !(S.sim && (S.leader || S.trader))
        ? ["game"]
        : S.leader === "МСОП"
          ? ["lead", "trade"]
          : S.trader
            ? ["trade"]
            : cmdFac()
              ? ["lead"]
              : ["journal"]; // друга вкладка залежить від ролі, решта — у «Ще»
    for (const [k, b, r] of [
      ["game", "navGame"],
      ["trade", "navTrade", "trRow"],
      ["lead", "navLead", "leadRow"],
      ["journal", "navJrn", "jrnRow"],
    ]) {
      $(b).hidden = !sl.includes(k);
      if (k === "game") continue;
      if (sl.includes(k)) delete PARENT[k];
      else PARENT[k] = k === "trade" ? "game" : "more";
      $(r).hidden = sl.includes(k) || (k === "lead" && !cmdFac());
    }
    $("trBack").hidden = sl.includes("trade");
    $("trBack").dataset.go = org ? "game" : "more";
    $("jBack").hidden = sl.includes("journal");
    document.querySelector("#v-lead .backbar").hidden = sl.includes("lead");
  }
  const tr = $("trRow"),
    okTr = isTr() || org;
  tr.disabled = !okTr;
  tr.classList.toggle("lock", !okTr);
  txt("trSs", okTr ? "Оплата, виплати, ремонт, завдання" : "Недоступно: лише для торговців");
  $("gbar").hidden = true;
  const sv = $("svcSt");
  if (sv) sv.textContent = org ? "Ти увійшов як організатор." : "Доступ лише за паролем організатора.";
  if (cur !== "game" || !org) return;
  const d = new Date(),
    ns = d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds(),
    em = ((S.cfg && S.cfg.emis) || [])
      .filter(m => m.c !== undefined)
      .map(m => ({ s: m.c * 60, on: m.on }))
      .sort((a, b) => a.s - b.s);
  const nx = em.find(m => m.s + m.on > ns);
  txt(
    "gSt",
    nx
      ? nx.s <= ns
        ? "Викид іде (до " + clk(Math.round((nx.s + nx.on) / 60)) + ")"
        : "о " + clk(nx.s / 60) + ", триває " + Math.round(nx.on / 60) + " хв"
      : em.length
        ? "Сьогодні викидів більше немає"
        : "Викидів не задано",
  );
  txt(
    "gTm",
    "Зараз " +
      d.toLocaleTimeString("uk-UA", { hour: "2-digit", minute: "2-digit" }) +
      " · викидів: " +
      em.length +
      (S.cfg ? (S.pubV === S.cfg.v ? " · опубліковано гравцям ✓" : " · ще НЕ опубліковано") : ""),
  );
}

// ===== src/js/screens/game-tools.js
// ---------- інструменти для гравця ----------
async function cmdSend(pid, raw) {
  const url = TABLE_URL,
    key = GAME_KEY,
    game = GAME;
  if (!navigator.onLine) return "Немає інтернету на цьому телефоні — покажи QR гравцю.";
  try {
    const sg = await hmac16(key, "cmdq:" + game + ":" + pid + "|" + JSON.stringify(raw)),
      r = await (await fetch(url, { method: "POST", body: JSON.stringify({ cmdq: { game, pid, raw }, sig: sg }) })).json();
    return r.ok
      ? "Надіслано через інтернет ✓ Гравець отримає команду, щойно його КПК матиме зв'язок (до 2 хв, мертвий — до 30 с). Запасний варіант: QR нижче."
      : "Не надіслано: " + (r.error || "помилка скрипта") + ". Покажи QR гравцю.";
  } catch {
    return "Не вдалося зв'язатися зі скриптом Google. Покажи QR гравцю.";
  }
}
async function gGive(w, extra, title) {
  const pid = ($("gPid").value || "").trim().toUpperCase();
  if (!pid) return alert("Вкажи ID гравця: скануй його QR або введи вручну.");
  const c = Object.assign({ t: "H", w, i: pid, n: Math.random().toString(36).slice(2, 8) }, extra || {});
  $("gOutBox").hidden = false;
  $("gOutT").textContent = title + " · гравцю " + pid;
  $("gSendSt").textContent = "Надсилаю через інтернет…";
  const raw = await cmdMake(c);
  qrInto($("gOut"), raw);
  $("gSendSt").textContent = await cmdSend(pid, raw);
}
$("gScanP").onclick = () =>
  scanLive(d => {
    const p = String(d).split("|");
    if (p[0] === "MARS" && p[1] === "ID") $("gPid").value = p[2].split(".")[0];
    else alert("Це не ID гравця");
  });
$("gHeal").onclick = () => gGive("heal", 0, "Лікування");
$("gRev").onclick = () => gGive("rev", 0, "Воскресіння");
const ROLES = [
  { n: "Торговець", c: { t: "R", r: "trader" } },
  { n: "Звичайний гравець (зняти роль)", c: { t: "R", r: "plain", n: "R-plain" } },
].concat(
  FACS.slice(1).map((f, i) => ({
    n: "Лідер: " + f + (f === "МСОП" ? " (і торговець)" : ""),
    c: { t: "R", r: "lead", f: i + 1, n: "R-lead-" + (i + 1) },
  })),
);
$("gRoles").onclick = async e => {
  const c = e.target.closest("[data-rcopy],[data-rqr]");
  if (!c) return;
  const r = ROLES[+(c.dataset.rcopy ?? c.dataset.rqr)],
    raw = await cmdMake({
      ...r.c,
      ...(r.c.r === "lead" && (S.ksCfg || {})[FACS[r.c.f]] ? { k: S.ksCfg[FACS[r.c.f]] } : {}),
      n: "R-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
    });
  if (c.dataset.rqr !== undefined) {
    $("roleT").textContent = r.n;
    qrInto($("roleQr"), raw);
    $("roleBox").hidden = false;
  } else {
    try {
      await navigator.clipboard.writeText(raw);
      c.textContent = "Скопійовано";
      setTimeout(() => (c.textContent = "Копіювати"), 1500);
    } catch {
      prompt("Скопіюй код:", raw);
    }
  }
};
$("roleOk").onclick = () => {
  $("roleBox").hidden = true;
};
$("svcShow").onchange = () => {
  $("svcPass").type = $("svcShow").checked ? "text" : "password";
};
$("svcLogin").onclick = async () => {
  $("svcErr").textContent = "Перевіряю пароль…";
  const e = await orgLogin($("svcPass").value);
  $("svcErr").textContent = e || "";
  if (!e) {
    $("svcPass").value = "";
    draw();
    tab("game");
  }
};
$("svcImp").onclick = async () => {
  const e = await orgKeyImport($("svcKey").value);
  $("svcErr").textContent = e || "";
  if (!e) {
    $("svcKey").value = "";
    draw();
    tab("game");
  }
};
$("svcDel").onclick = () => {
  sure("Видалити ключ організатора з цього КПК?", () => {
    if (S.sim) simStop();
    localStorage.removeItem(ORGK);
    draw();
    tab("state");
  });
};

// ===== src/js/screens/ach-qr.js
// ---------- організатор: досягнення за QR ----------
// Гравець виконав умову, а КПК не зарахував (сів датчик тощо): організатор вибирає досягнення й показує код.
// Код підписано, діє 10 хв і сам оновлюється, поки вікно відкрите; фото старого коду не спрацює.
const ACQ_SEC = 600;
let acqId = "",
  acqAt = 0;
function achQrList() {
  let g = "";
  $("gAchL").innerHTML = ACH.map(a => {
    const h = a.g === g ? "" : `<div class="lbl">${a.g}</div>`;
    g = a.g;
    return `${h}<button type="button" class="acq" data-acq="${a.id}"><b>${a.n}</b><small>За що: ${a.c}</small></button>`;
  }).join("");
}
async function acqDraw() {
  acqAt = nowS();
  const id = acqId,
    raw = await cmdMake({ t: "A", x: id, e: nowS() + ACQ_SEC });
  if (id === acqId) qrInto($("aqQr"), raw);
}
$("gAchL").onclick = e => {
  const b = e.target.closest("[data-acq]"),
    a = b && ACH.find(x => x.id === b.dataset.acq);
  if (!a) return;
  acqId = a.id;
  $("aqT").textContent = a.n;
  $("aqC").textContent = "За що: " + a.c;
  $("aqP").textContent = "Бонус: " + a.p;
  const pid = ($("gPid").value || "").trim().toUpperCase();
  $("aqSend").hidden = !pid;
  $("aqSend").textContent = "Надіслати гравцю " + pid;
  $("achBox").hidden = false;
  acqDraw();
};
// раз на секунду з drawGame: код, показаний понад 5 хв, підписується заново
function acqTick() {
  if (acqId && nowS() - acqAt > ACQ_SEC / 2) acqDraw();
}
const acqHide = () => {
  acqId = "";
  $("achBox").hidden = true;
};
$("aqOk").onclick = acqHide;
$("aqSend").onclick = async () => {
  const x = acqId;
  acqHide();
  await gGive("ach", { x }, "Досягнення «" + ACH.find(a => a.id === x).n + "»");
  $("gOutBox").scrollIntoView({ block: "center" });
};

// ===== src/js/screens/browser-check.js
// ---------- у правильному браузері? ----------
(function () {
  const ua = navigator.userAgent,
    ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1),
    and = /Android/.test(ua),
    url = location.href.split("#")[0];
  const ok = btOk();
  $("platOk").hidden = !ok;
  $("platAsk").hidden = ok;
  $("platBf").href = "bluefy://open?url=" + encodeURIComponent(url);
  $("platCr").href =
    "intent://" +
    url.replace(/^https?:\/\//, "") +
    "#Intent;scheme=" +
    (location.protocol === "http:" ? "http" : "https") +
    ";package=com.android.chrome;end";
  const show = w => {
    $("platIosBox").hidden = w !== "ios";
    $("platAndBox").hidden = w !== "and";
    $("platIos").classList.toggle("am", w === "ios");
    $("platAnd").classList.toggle("am", w === "and");
  };
  $("platIos").onclick = () => show("ios");
  $("platAnd").onclick = () => show("and");
  if (!ok) show(ios ? "ios" : and ? "and" : "");
  const cp = async () => {
    try {
      await navigator.clipboard.writeText(url);
      alert("Посилання скопійовано");
    } catch {
      prompt("Скопіюй посилання:", url);
    }
  };
  $("platCp1").onclick = $("platCp2").onclick = cp;
})();

// ===== src/js/screens/detector.js
// ---------- детектор аномалій ----------
const DET_MIN = -95,
  DET_MAX = -25;
function detLevel(r) {
  const T = TH(),
    o = +S.sensOff || 0,
    xs = [DET_MIN, T.aW + o, T.aM + o, T.aN + o, DET_MAX],
    ys = [0, 25, 50, 75, 100];
  if (r <= xs[0]) return 0;
  if (r >= xs[4]) return 100;
  for (let i = 0; i < 4; i++) if (r <= xs[i + 1]) return ys[i] + ((r - xs[i]) / Math.max(1, xs[i + 1] - xs[i])) * 25;
  return 100;
}
function detSet(r, label) {
  const lv = r === null ? 0 : detLevel(r);
  $("dneedle").style.transform = "rotate(" + (-59 + 1.18 * lv).toFixed(1) + "deg)";
  $("dnum").textContent = r === null ? "---" : Math.round(r) + " dBm";
  $("dnum").removeAttribute("textLength");
  if (r !== null && $("dnum").textContent.length > 6) {
    $("dnum").setAttribute("textLength", 300);
    $("dnum").setAttribute("lengthAdjust", "spacingAndGlyphs");
  }
  const on = (S.sim && r !== null) || (sensWant && typeof sensDev !== "undefined" && sensDev && sensDev.gatt && sensDev.gatt.connected);
  $("dlbl").textContent = r === null ? (on ? "СИГНАЛУ НЕМАЄ" : "ДАТЧИК НЕ ПІДКЛЮЧЕНО") : label.toUpperCase();
  $("dlg").style.opacity = on ? 1 : 0;
  $("dly").style.opacity = r !== null ? 1 : 0;
  $("dlr").style.opacity = r !== null && lv >= 50 ? 1 : 0;
}
detSet(null);
function detSt() {
  const on = S.sim || !!(sensDev && sensDev.gatt && sensDev.gatt.connected),
    p = S.place,
    a = p.startsWith("anom"),
    r = p.startsWith("rad");
  const [t, x, c] = !on
    ? ["Датчик не під'єднано", sensWant ? "З'єднуюсь…" : "Увімкни датчик і натисни «Під'єднати датчик».", ""]
    : p === "anomWeak"
      ? ["Аномалія неподалік", "−30 % здоров'я за хвилину. Далі не йди.", "bad"]
      : a
        ? ["Аномалія поруч", "−70 % здоров'я за хвилину. Відходь негайно!", "bad"]
        : r
          ? ["Радіоактивна пляма", "Радіація росте. Виходь із плями.", "warn"]
          : ownBase()
            ? ["Своя база", "Лікування +10 % за хвилину.", "good"]
            : isBase(p)
              ? ["Чужа база", "Тут не відродишся.", "warn"]
              : p === "shelter"
                ? ["Укриття", "", "good"]
                : ["Чисто", "Загроз поруч немає.", "good"];
  if ($("dStT").textContent !== t) $("dStT").textContent = t;
  if ($("dStS").textContent !== x) $("dStS").textContent = x;
  $("dSt").className = "dst " + c;
  $("sConn").classList.toggle("am", !sensWant);
}

// повзунок чутливості + джерело на приладі (зліва МІН = менш чутливо)
const SL0 = 210,
  SL1 = 645;
function knobShow(v) {
  v = Math.max(-35, Math.min(-17, v));
  $("dknob").style.transform = "translateX(" + (SL0 + ((-17 - v) / 18) * (SL1 - SL0)).toFixed(1) + "px)";
  $("dkv").textContent = (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v) + " дБм";
}
(() => {
  const el = $("dkhit"),
    svg = $("dsvg");
  let on = false;
  const at = e => {
    const p = svg.createSVGPoint();
    p.x = e.clientX;
    p.y = e.clientY;
    const q = p.matrixTransform(svg.getScreenCTM().inverse());
    const t = Math.max(0, Math.min(1, (q.x - SL0) / (SL1 - SL0)));
    setSensOff(-17 - t * 18);
  };
  el.addEventListener("pointerdown", e => {
    if (e.pointerType === "touch") return;
    on = true;
    el.setPointerCapture(e.pointerId);
    at(e);
    e.preventDefault();
  });
  el.addEventListener("pointermove", e => {
    if (on && e.pointerType !== "touch") at(e);
  });
  el.addEventListener("pointerup", () => {
    on = false;
  });
  el.addEventListener("pointercancel", () => {
    on = false;
  });
  const tt = e => {
    const t = e.touches[0] || e.changedTouches[0];
    if (t) at(t);
    e.preventDefault();
  };
  el.addEventListener("touchstart", tt, { passive: false });
  el.addEventListener("touchmove", tt, { passive: false });
  knobShow(S.sensOff);
})();
// джерело сигналу — напис на приладі та внизу; порожньо — джерела немає
function svgText(id, t, ch, max) {
  const e = $(id);
  e.removeAttribute("textLength");
  e.textContent = t;
  if (t.length * ch > max) {
    e.setAttribute("textLength", max);
    e.setAttribute("lengthAdjust", "spacingAndGlyphs");
  }
}
function detSrc(t) {
  t = t ? t.toUpperCase() : "ДЖЕРЕЛА НЕМАЄ";
  svgText("dls", t, 17, 420);
  svgText("dsrc", t, 29, 620);
}

// ===== src/js/screens/tabs.js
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

// ===== src/js/screens/journal.js
// ---------- журнал ----------
// один сюжетний квест на фракцію (поки ті самі демо-завдання; справжні — від Реймона)
const STORY = { Вільні: "Q1", Привид: "Q3", "Х.І.М.І.К.": "Q2", Бандити: "Q3", Долг: "Q3", Воля: "Q2", МСОП: "Q1" };
let nKey = "",
  jKey = "",
  jSel = null,
  nCat = "all",
  nSel = null,
  jOpen = false,
  nOpen = false;
$("jItems").onclick = e => {
  const tr = e.target.closest("[data-trk]");
  if (tr) return trkTap(tr.dataset.trk);
  const b = e.target.closest("[data-q]");
  if (b && isOrd(b.dataset.q)) return ordOpen(b.dataset.q);
  if (b) {
    jSel = b.dataset.q;
    jOpen = true;
    drawJ();
  }
};
$("jDet").onclick = e => {
  const tr = e.target.closest("[data-trk]");
  if (tr) return questMap(tr.dataset.trk);
  if (ordClick(e)) return;
  if (e.target.closest(".back")) {
    jOpen = false;
    drawJ();
  }
};
function questRow(id, trk) {
  const q = QUESTS[id],
    st = S.quests[id];
  return `<div class="jrow${id === trk ? " tr" : ""}"><button class="item ${st.done ? "ok" : ""}" data-q="${id}"><span class="ic"><b>${st.done ? "✓" : "!"}</b></span><span><div class="tt">${q.n}</div><div class="ss">${q.who} · ${st.done ? "виконано" : `етап ${st.step + 1}/${q.steps.length}`}</div></span></button>${st.done ? "" : `${trkBtn(id, trk)}`}</div>`;
}
function questHtml(id, trk) {
  const q = QUESTS[id],
    st = S.quests[id];
  return `<div class="hero"><h2>${q.n}</h2><div class="sub">${q.who} · <em>${st.done ? "виконано" : id === trk ? "відстежується" : "у списку"}</em></div></div>
    <div class="pad"><div class="lbl" style="margin-top:0">Завдання:</div><ul class="steps">${q.steps.map((t, i) => (i < st.step || st.done ? `<li><span class="m">✓</span>${t}</li>` : i === st.step ? `<li class="cur"><span class="m">◉</span>${t}</li>` : "")).join("")}</ul>
    ${!st.done && st.step === q.steps.length - 1 ? `<div class="card" style="border-left-color:var(--or)"><div class="row" style="align-items:center"><div style="flex:1"><b style="font:500 15px var(--fh, Oswald),sans-serif;color:var(--or2)">Готово до здачі</b><div class="note">Здавати: ${TRADERS[q.to]}</div></div><button class="btn am" id="handBtn">Здати завдання</button></div><div class="idq" id="handBox" style="border:0;padding:10px 0 0;background:none" hidden><div id="handQr"></div><div class="note">Покажи цей QR торговцю. Він натисне «Видати нагороду» і покаже тобі QR нагороди — відскануй його кнопкою «Сканувати» в Профілі.</div></div></div>` : ""}
    <div class="lbl">Опис:</div><div class="desc">${q.d}</div><span class="reward">Нагорода: ${q.reward} ₴${q.items.length ? " + " + q.items.join(", ") : ""}</span></div><div class="backbar"><button class="btn back">← До завдань</button>${st.done ? "" : `${trkBig(id, trk)}`}</div>`;
}
function drawJ() {
  const ids = Object.keys(S.quests)
      .filter(id => QUESTS[id])
      .sort((a, b) => S.quests[a].done - S.quests[b].done),
    trk = trackedQuest();
  put(
    "jItems",
    [...ordAll().filter(id => !S.orders[id].done), ...ids, ...ordAll().filter(id => S.orders[id].done)]
      .map(id => (isOrd(id) ? ordRow(id, trk) : questRow(id, trk)))
      .join("") || `<div class="note">Завдань ще немає. Їх дає лідер фракції або NPC.</div>`,
  );
  const od = isOrd(jSel) && ordMine(jSel) && S.orders[jSel],
    q = od || QUESTS[jSel],
    st = od || S.quests[jSel];
  const key = [jOpen, jSel, trk, st && st.step, st && st.done].join("|");
  if (key === jKey && jOpen) return;
  jKey = key;
  $("jList").hidden = jOpen && !!q;
  $("jDet").hidden = !(jOpen && q);
  if (jOpen && od) $("jDet").innerHTML = ordHtml(jSel, trk);
  else if (jOpen && q) $("jDet").innerHTML = questHtml(jSel, trk);
  const hb = $("handBtn");
  if (hb)
    hb.onclick = () => {
      $("handBox").hidden = false;
      qrInto($("handQr"), mk("HAND", `${MY_ID}.${jSel}.${csName()}`));
    };
}

// ===== src/js/screens/notes.js
// ---------- нотатки ----------
$("nCat").onclick = e => {
  const b = e.target.closest("[data-n]");
  if (!b) return;
  nCat = b.dataset.n;
  drawN();
};
const nGo = id => {
  nSel = id;
  nOpen = true;
  S.notes[id].read = true;
  save();
  drawN();
  $("v-notes").scrollTop = 0;
};
$("nItems").onclick = e => {
  if (e.target.closest("[data-nscan]")) return scanLive(d => scanIn(d));
  const b = e.target.closest("[data-nid]");
  if (b) nGo(b.dataset.nid);
};
$("nDet").onclick = e => {
  const st = e.target.closest("[data-nid]");
  if (st) return nGo(st.dataset.nid);
  if (e.target.closest("#nGive")) return giveShow(nSel);
  if (e.target.closest(".back")) {
    nOpen = false;
    drawN();
    return;
  }
  const pb = e.target.closest("[data-play]");
  if (pb) {
    const n = S.notes[pb.dataset.play];
    $("aTm").textContent = "приклад";
    if (!n.heard) {
      n.heard = true;
      S.st.audio++;
      save();
      draw();
    }
  }
};
$("nDet").addEventListener(
  "play",
  e => {
    const id = e.target.dataset && e.target.dataset.aid,
      n = id && S.notes[id];
    if (n && !n.heard) {
      n.heard = true;
      S.st.audio++;
      save();
      draw();
    }
  },
  true,
);
// програвач записів: кругла кнопка й смужка звуку. Смужка — справжня гучність запису; дотик до неї перемотує.
const AUD_N = 90,
  audPk = {};
const audTm = t => Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
const audFake = id => {
  let x = 7;
  for (const c of String(id)) x = (x * 31 + c.charCodeAt(0)) >>> 0;
  return Array.from({ length: AUD_N }, (_, i) => {
    x = (x * 1103515245 + 12345) >>> 0;
    return 0.12 + ((0.75 * ((x >>> 16) & 255)) / 255) * (0.45 + 0.55 * Math.abs(Math.sin(i * 0.31)));
  });
};
const audWave = p =>
  p
    .map((v, i) => {
      const h = Math.max(2.5, v * 56);
      return `<rect x="${i * 4 + 0.8}" y="${(30 - h / 2).toFixed(1)}" width="2.4" height="${h.toFixed(1)}" rx="1.2"/>`;
    })
    .join("");
const audBar = at =>
  `<div class="aud"><button type="button" id="aPlay" class="apl" aria-label="Слухати" ${at}><svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="21.5"/><path class="ap" d="M19.5 15.8v16.4a1.6 1.6 0 0 0 2.4 1.4l13-8.2a1.6 1.6 0 0 0 0-2.8l-13-8.2a1.6 1.6 0 0 0-2.4 1.4z"/><path class="as" d="M17.5 15.5h4.6v17h-4.6zM26 15.5h4.6v17H26z"/></svg></button><svg class="awv" id="aWv" viewBox="0 0 360 60" preserveAspectRatio="none">${audWave(audPk[nSel] || audFake(nSel))}</svg><span class="atm" id="aTm"></span></div>`;
function audInit(a, u, id) {
  const b = $("aPlay"),
    w = $("aWv"),
    box = b.parentElement;
  let last = -1,
    raf = 0;
  const len = () => (isFinite(a.duration) && a.duration > 0 ? a.duration : 0),
    paint = () => {
      const d = len(),
        k = d ? Math.round((a.currentTime / d) * AUD_N) : 0;
      if (k !== last) {
        last = k;
        [...w.children].forEach((r, i) => r.classList.toggle("on", i < k));
      }
      $("aTm") && b.isConnected && ($("aTm").textContent = d ? audTm(a.paused && !a.currentTime ? d : a.currentTime) : "");
    };
  const loop = () => {
      paint();
      raf = !a.paused && b.isConnected ? requestAnimationFrame(loop) : 0;
    },
    st = () => {
      box.classList.toggle("play", !a.paused);
      b.setAttribute("aria-label", a.paused ? "Слухати" : "Пауза");
      if (!a.paused && !raf) loop();
      else paint();
    };
  b.onclick = () => {
    if (a.paused) a.play().catch(() => {});
    else a.pause();
  };
  ["play", "pause", "loadedmetadata", "seeked"].forEach(t => a.addEventListener(t, st));
  a.addEventListener("ended", () => {
    a.currentTime = 0;
    st();
  });
  const seek = e => {
    const r = w.getBoundingClientRect(),
      d = len();
    if (d) {
      a.currentTime = Math.max(0, Math.min(0.995, (e.clientX - r.left) / r.width)) * d;
      paint();
    }
  };
  let dn = false;
  w.onpointerdown = e => {
    dn = true;
    try {
      w.setPointerCapture(e.pointerId);
    } catch {}
    seek(e);
  };
  w.onpointermove = e => {
    if (dn) seek(e);
  };
  w.onpointerup = w.onpointercancel = () => {
    dn = false;
  };
  if (!audPk[id])
    fetch(u)
      .then(r => r.arrayBuffer())
      .then(q => new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 1, 22050).decodeAudioData(q))
      .then(q => {
        const c = q.getChannelData(0),
          n = c.length / AUD_N,
          p = [];
        for (let i = 0; i < AUD_N; i++) {
          let m = 0,
            k = 0;
          for (let j = Math.floor(i * n); j < (i + 1) * n; j += 3) {
            m += c[j] * c[j];
            k++;
          }
          p.push(Math.sqrt(m / (k || 1)));
        }
        const mx = Math.max(...p) || 1;
        audPk[id] = p.map(v => Math.pow(v / mx, 0.75));
        if (w.isConnected) {
          w.innerHTML = audWave(audPk[id]);
          last = -1;
          paint();
        }
      })
      .catch(() => {});
  st();
}
const N_T = [
    ["msg", "Листи"],
    ["doc", "Документи"],
    ["audio", "Аудіо"],
  ],
  nKind = id => NOTES[id].t;
const N_I = {
  msg: '<path d="M3 6h18v12H3zM3 7l9 7 9-7"/>',
  doc: '<path d="M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6"/>',
  audio:
    '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="8.500" cy="12" r="2"/><circle cx="15.500" cy="12" r="2"/><path d="M10.500 12h3"/>',
};
const nPl = (n, a, b, c) =>
  n + " " + (n % 10 === 1 && n % 100 !== 11 ? a : n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? b : c);
// непрочитані вгорі, далі від найновішого
const nAll = () =>
  Object.keys(S.notes)
    .filter(id => NOTES[id])
    .reverse();
const nList = () => {
  const l = nAll().filter(id => nCat === "all" || nKind(id) === nCat);
  return [...l.filter(id => !S.notes[id].read), ...l.filter(id => S.notes[id].read)];
};
let nOrd = [];
function drawN() {
  const all = nAll(),
    nw = all.filter(id => !S.notes[id].read).length,
    cats = N_T.filter(([k]) => all.some(id => nKind(id) === k));
  if (nCat !== "all" && !cats.some(c => c[0] === nCat)) nCat = "all";
  txt(
    "nSub",
    all.length ? nPl(all.length, "запис", "записи", "записів") + (nw ? ` · ${nPl(nw, "новий", "нові", "нових")}` : "") : "Поки порожньо",
  );
  const ch =
    cats.length < 2
      ? ""
      : [["all", "Усі"], ...cats]
          .map(
            ([k, t]) =>
              `<button type="button" class="${k === nCat ? "on" : ""}" aria-pressed="${k === nCat}" data-n="${k}">${t} <i>${k === "all" ? all.length : all.filter(id => nKind(id) === k).length}</i></button>`,
          )
          .join("");
  if ($("nCat").innerHTML !== ch) $("nCat").innerHTML = ch;
  const ids = nList();
  if (!nOpen) nOrd = ids;
  const h =
    ids
      .map(id => {
        const n = NOTES[id],
          q = S.notes[id],
          k = nKind(id);
        return `<button type="button" class="nrow ${q.read ? "" : "new"}" data-nid="${id}"><span class="nic"><svg viewBox="0 0 24 24">${N_I[k]}</svg></span><span class="t"><b>${n.n}</b><small>${n.s}${q.by ? " · передав " + esc(q.by) : ""}</small></span><em>${q.read ? (k === "audio" && !q.heard ? "не прослухано" : q.at ? esc(q.at) : "") : "Нове"}</em></button>`;
      })
      .join("") ||
    `<div class="nemp"><svg viewBox="0 0 24 24">${N_I.doc}</svg><b>Записів ще немає</b><p>Шукай на полігоні QR на КПК загиблих, документах і касетах. Відскануй, і запис з'явиться тут.</p><button class="btn am" type="button" data-nscan>Сканувати</button></div>`;
  if ($("nItems").dataset.h !== h) {
    put("nItems", h);
    $("nItems").dataset.h = h;
  }
  const n = NOTES[nSel];
  const key = [nOpen, nSel, S.faction, S.leader].join("|");
  if (key === nKey && nOpen) return;
  nKey = key;
  $("nList").hidden = nOpen && !!n;
  $("nDet").hidden = !(nOpen && n);
  {
    const a = $("pAud");
    if (a) a.pause();
  }
  const nx = nOrd.indexOf(nSel),
    nb = (d, t) => {
      const id = nOrd[nx + d];
      return nOrd.length < 2
        ? ""
        : `<button class="btn" type="button" ${id && nx >= 0 ? `data-nid="${id}"` : "disabled"} aria-label="${t}">${d < 0 ? "‹" : "›"}</button>`;
    },
    who = n && n.t === "msg" && n.b.find(x => x[0]) ? n.b.find(x => x[0])[0] : "";
  if (nOpen && n)
    put(
      "nDet",
      `<div class="hero ph"><h2>${n.n}</h2><div class="sub"><em>${n.s}</em></div></div><div class="pad note-body">${n.img ? `<img class="pcov" id="pCov" alt="" hidden>` : ""}
    ${n.file ? (n.t === "audio" ? `<audio preload="metadata" id="pAud" data-aid="${nSel}"></audio>` + audBar("") : `<img class="pimg" id="pImg" alt="">`) : n.t === "audio" ? `${audBar(`data-play="${nSel}"`)}<div class="lbl" style="margin-top:0">Розшифровка:</div>` : ""}
    ${n.b.map(([w, t], i) => (who && w ? `<div class="nbub ${w === who ? "" : "r"}">${i && n.b[i - 1][0] === w ? "" : `<b>${w}</b>`}${t}</div>` : `<p>${w ? `<b>${w}:</b> ` : ""}${t}</p>`)).join("")}${giveNote()}</div><div class="backbar nbk">${giveBtn()}${nb(-1, "Попередній запис")}<button class="btn back">До архіву</button>${nb(1, "Наступний запис")}</div>`,
    );
  if (nOpen && n && n.img)
    packFile(n.img).then(u => {
      const c = $("pCov");
      if (c && u) {
        c.src = u;
        c.hidden = false;
      }
    });
  if (nOpen && n && n.file)
    packFile(n.file).then(u => {
      const a = $("pAud"),
        im = $("pImg");
      if (a) {
        a.src = u || "";
        if (u) audInit(a, u, nSel);
      }
      if (im) im.src = u || "";
      if (!u)
        $("nDet")
          .querySelector(".note-body")
          .insertAdjacentHTML("afterbegin", `<p class="err">Файл не знайдено. Завантаж матеріали гри в Архіві.</p>`);
    });
}

// ===== src/js/link/pack.js
// ---------- матеріали гри (пакет) ----------
const packUrl = f => new URL(PACK_DIR + f, document.baseURI).href;
const packMem = new Map(),
  packBox = async () => {
    try {
      return await caches.open(PACK_CACHE);
    } catch {
      return { match: async u => packMem.get(u)?.clone(), put: async (u, q) => void packMem.set(u, q) };
    }
  };
async function packFile(f) {
  try {
    const c = await packBox(),
      r = await c.match(packUrl(f));
    return r ? URL.createObjectURL(await r.blob()) : null;
  } catch {
    return null;
  }
}
function packApply(m) {
  (m.items || []).forEach(it => {
    NOTES[it.id] = {
      t: it.type === "audio" ? "audio" : it.type === "msg" ? "msg" : "doc",
      n: it.title,
      s: it.sub || "",
      b: (it.text || "")
        .split(/\n+/)
        .filter(Boolean)
        .map(t => ["", t]),
      file: it.file || "",
      img: it.img || "",
      bg: it.bg || "",
    };
  });
  packV = m.version || 0;
  packLoaded = !!(m.items && m.items.length);
}
function packUi(txt, ok) {
  $("packTx").textContent = $("regPackTx").textContent = txt;
  $("packBar").classList.toggle("ok", !!ok);
  $("regPack").classList.toggle("ok", !!ok);
  $("regPackBtn").hidden = !!ok;
  $("regGo").disabled = !packLoaded;
}
async function packRestore() {
  try {
    const c = await packBox(),
      r = await c.match(packUrl("manifest.json"));
    if (r) {
      const m = await r.json();
      packApply(m);
      packUi(`Матеріали гри збережено (${(m.items || []).length})`, true);
      nKey = "";
      drawN();
    }
  } catch {}
}
async function packDownload() {
  const b = $("packBtn"),
    b2 = $("regPackBtn");
  b.disabled = b2.disabled = true;
  packUi("Завантаження…");
  try {
    const c = await packBox(),
      mr = await fetch(packUrl("manifest.json") + "?t=" + Date.now(), { cache: "no-store" });
    if (!mr.ok) throw 0;
    const m = await mr.clone().json(),
      items = m.items || [];
    let n = 0;
    for (const it of items) {
      for (const f of [it.file, it.img])
        if (f) {
          const r = await fetch(packUrl(f), { cache: "no-store" });
          if (!r.ok) throw 0;
          await c.put(packUrl(f), r);
        }
      packUi(`Завантаження ${++n}/${items.length}…`);
    }
    await c.put(packUrl("manifest.json"), mr);
    await Promise.race([mapFetch(), new Promise(r => setTimeout(r, 8000))]);
    packApply(m);
    packUi(`Матеріали гри збережено (${items.length})`, true);
    nKey = "";
    drawN();
  } catch {
    if (packLoaded) packUi("Матеріали гри збережено", true);
    else packUi("Не вдалося завантажити. Перевір інтернет і спробуй ще раз.");
  }
  b.disabled = b2.disabled = false;
}
$("packBtn").onclick = $("regPackBtn").onclick = packDownload;
packRestore()
  .then(() => packUi(packLoaded ? $("packTx").textContent : "Матеріали гри не завантажено", packLoaded))
  .then(packFresh);
// матеріали вже є, але вийшла новіша версія — КПК довантажує її сам, коли є інтернет
async function packFresh() {
  if (!packLoaded || !navigator.onLine) return;
  try {
    const r = await fetch(packUrl("manifest.json") + "?t=" + Date.now(), { cache: "no-store" });
    if (r.ok && ((await r.json()).version || 0) > packV) await packDownload();
  } catch {}
}
addEventListener("online", packFresh);

// ===== src/js/mechanics/payments.js
// ---------- перекази й рахунки ----------
// Рахунок: MARS|BILL|хто.сума.номер.ім'я.за що. Оплата: MARS|PAY|платник.номер.сума.кому.рахунок.ім'я.
// Платник списує гроші в себе; отримувач зараховує їх з інтернету або сканує QR квитанції.
const pTx = (t, n) =>
  String(t || "")
    .replace(/[|.\n]/g, " ")
    .trim()
    .replace(new RegExp("^(.{" + (n - 1) + "}).{2,}$"), "$1…");
const myRole = () => (isTr() ? "торговець " : S.leader ? "лідер " : cmdFac() ? "заступник " : "") + (S.prof.cs || MY_ID);
function ppl(id, cs) {
  if (!id || id === MY_ID) return;
  S.ppl = [{ id, cs: cs || (S.ppl || []).find(x => x.id === id)?.cs || "" }, ...(S.ppl || []).filter(x => x.id !== id)].slice(0, 6);
}
function payRead(p) {
  if (sig(p[1] + p[2]) !== p[3]) return { e: "ПІДРОБКА: підпис не збігається" };
  const a = p[2].split(".");
  if (p[1] === "ID")
    return a[0] === MY_ID
      ? { e: "Це твій власний QR. Його сканує той, хто платить." }
      : { to: a[0], name: idName(a.slice(1).join(".")), amt: 0, bill: 0, what: "" };
  const r = { to: a[0], amt: Math.floor(+a[1]), bill: +a[2], name: a[3] || "", what: a.slice(4).join(" ") };
  if (r.to === MY_ID) return { e: "Це твій власний рахунок. Його сканує той, хто платить." };
  if (!(r.amt > 0) || !r.bill) return { e: "Рахунок пошкоджено" };
  if (S.used.includes(`BILL:${r.to}.${r.bill}`)) return { e: "Цей рахунок ти вже сплатив. Квитанція: «Рахунок» → «Останні платежі»." };
  return r;
}
const payErr = a => (S.dead ? "Мертві не платять" : !(a > 0) ? "Вкажи суму" : S.bal < a ? `Не вистачає грошей: на рахунку ${S.bal} ₴` : "");
// недоставлені платежі не забуваємо, скільки б їх не було; доставлених тримаємо 20 для списку
const outsAdd = o => {
  let n = 0;
  S.outs = [o, ...(S.outs || [])].filter(x => !x.sent || ++n <= 20);
};
function payMake(r, a) {
  S.payN++;
  S.bal -= a;
  if (r.bill) S.used.push(`BILL:${r.to}.${r.bill}`);
  else S.st.given += a;
  const o = {
    n: S.payN,
    code: mk("PAY", `${MY_ID}.${S.payN}.${a}.${r.to}.${r.bill || 0}.${pTx(S.prof.cs, 20)}`),
    to: r.to,
    name: r.name,
    amt: a,
    what: r.what,
    t: hhmm(),
    sent: 0,
  };
  hist(-a, (r.what ? r.what + " · " : "Кому: ") + (r.name ? r.name + " (" + r.to + ")" : r.to));
  outsAdd(o);
  ppl(r.to, r.name);
  return o;
}
let payReq = null,
  payShown = 0,
  payFrom = ""; // звідки платили: торговець повертається до торгівлі
function payOpen(r) {
  if (S.dead) return showRes({ e: "Мертві не платять" });
  payReq = r;
  payFrom = cur;
  $("paT").textContent = r.bill ? "Рахунок на оплату" : "Переказ";
  $("paWho").textContent = r.name ? r.name + " · " + r.to : "Гравець " + r.to;
  $("paWhat").textContent = r.what || "";
  $("paFix").hidden = !r.amt;
  $("paFix").textContent = r.amt + " ₴";
  $("paEd").hidden = !!r.amt;
  $("payAmt").value = r.amt || "";
  $("payErr").textContent = "";
  payCalc();
  $("payAsk").hidden = false;
  if (!r.amt) setTimeout(() => $("payAmt").focus(), 60);
}
function payCalc() {
  const a = Math.floor(+$("payAmt").value) || 0;
  $("payMk").textContent = a > 0 ? `Заплатити ${a} ₴` : "Заплатити";
  $("paLeft").textContent = `На рахунку ${S.bal} ₴` + (a > 0 && a <= S.bal ? `, залишиться ${S.bal - a} ₴` : "");
  $("payErr").textContent = a > S.bal ? payErr(a) : "";
}
$("payAmt").oninput = payCalc;
$("paQ").innerHTML = [100, 300, 500, 1000].map(x => `<button class="btn" type="button" data-q="${x}">+${x}</button>`).join("");
$("paQ").onclick = e => {
  const b = e.target.closest("[data-q]");
  if (b) {
    $("payAmt").value = (Math.floor(+$("payAmt").value) || 0) + +b.dataset.q;
    payCalc();
  }
};
$("paNo").onclick = () => {
  $("payAsk").hidden = true;
  payReq = null;
};
$("payMk").onclick = () => {
  const a = Math.floor(+$("payAmt").value),
    e = payErr(a);
  if (e || !payReq) return ($("payErr").textContent = e);
  const o = commit(() => payMake(payReq, a));
  if (!o) return ($("payErr").textContent = SAVE_ERR);
  payReq = null;
  $("payAsk").hidden = true;
  tone(1200, 0.1);
  payShow(o);
  draw();
  outsFlush();
};
function payShow(o) {
  payShown = o.n;
  $("pdAmt").textContent = o.amt + " ₴";
  $("pdWho").textContent = (o.name ? o.name + " · " : "") + o.to + (o.what ? " · " + o.what : "") + " · " + o.t;
  qrInto($("payQr"), o.code);
  $("pdCode").textContent = shortMake(o.code);
  payStat();
  $("payDone").hidden = false;
}
function payStat() {
  const o = (S.outs || []).find(x => x.n === payShown);
  if (o)
    $("paySt").textContent = o.sent
      ? "Надіслано через інтернет ✓ Отримувач побачить гроші сам. Якщо в нього немає зв'язку, хай відсканує цей QR або введе код."
      : "Покажи цей QR отримувачу: він сканує його або вводить код вручну, і гроші зараховано. З'явиться інтернет, КПК надішле їх сам.";
}
$("pdOk").onclick = () => {
  $("payDone").hidden = true;
  tab((S.outs || []).find(x => x.n === payShown)?.kasa ? "lead" : payFrom === "trade" ? "trade" : "money");
};
// неотримані платежі КПК досилає сам, щойно є інтернет
let outBusy = false;
async function outsFlush() {
  if (outBusy || S.sim || !navigator.onLine) return;
  outBusy = true;
  let bad = 0;
  try {
    for (const o of (S.outs || []).filter(x => !x.sent)) {
      const r = await cmdSend(o.to, o.code);
      if (/^Не надіслано/.test(r) && ++bad < 3) continue; // скрипт відмовив саме цьому отримувачу: решта не чекає
      if (!/^Надіслано/.test(r)) break;
      const q = (S.outs || []).find(x => x.code === o.code);
      if (q) q.sent = 1;
      save();
      payStat();
      if (cur === "money") drawMoney();
    }
  } catch {}
  outBusy = false;
}
addEventListener("online", () => outsFlush());
setInterval(outsFlush, 45000);
function payFx(a, who) {
  if (simQuiet) return;
  $("useImg").src = COIN_IMG;
  $("useTx").textContent = "+" + a + " ₴";
  $("useSub").textContent = who;
  $("useFx").hidden = false;
  clearTimeout(fxT);
  fxT = setTimeout(() => ($("useFx").hidden = true), 1800);
}

// ===== src/js/screens/bill.js
// --- рахунок, який показує отримувач ---
function billOpen(amt, what, list) {
  S.payN++;
  S.bill = { n: S.payN, amt, what: pTx(what, 34), list: list || "", paid: 0 };
  save();
  billDraw();
  $("bill").hidden = false;
}
function billDraw() {
  const b = S.bill;
  if (!b) return;
  const pd = b.paid > 0;
  $("blT").textContent = pd ? "✓ Оплачено" : b.amt ? "До сплати" : "Мій QR для оплати";
  $("blT").className = pd ? "okm" : "sk2";
  $("blAmt").textContent = pd ? b.paid + " ₴" : b.amt ? b.amt + " ₴" : "";
  $("bill").classList.toggle("pd", pd);
  $("blWhat").textContent = pd
    ? (isTr() && b.what ? "Видай:\n" + (b.list || b.what) + "\n\n" : "") + "Від: " + b.by
    : b.what || myRole() + " · " + MY_ID;
  $("blQr").hidden = pd;
  $("blEd").hidden = pd || !!b.amt;
  $("blScan").hidden = pd;
  $("blNo").textContent = pd ? "Готово" : "Закрити";
  $("blNo").classList.toggle("am", pd);
  const raw = b.amt ? mk("BILL", `${MY_ID}.${b.amt}.${b.n}.${pTx(myRole(), 24)}.${b.what}`) : idCode();
  if (!pd) qrInto($("blQr"), raw);
  $("blCodeB").hidden = pd;
  $("blCode").textContent = shortMake(raw);
  $("blNote").textContent = pd
    ? b.kasa
      ? "Гроші зараховано " + ksTo(b.kasa) + "."
      : "Гроші зараховано на твій рахунок."
    : "Платник сканує QR або вводить код. Немає інтернету: натисни «Сканувати підтвердження», код з його екрана теж можна ввести.";
}
function billPaid(a, who) {
  if (simQuiet || !S.bill || $("bill").hidden) return;
  S.bill.paid = a;
  S.bill.by = who;
  billDraw();
  if (cur === "trade") {
    cart = [];
    drawGoods();
  }
}
$("blNo").onclick = () => {
  $("bill").hidden = true;
};
$("blIn").onkeydown = e => {
  if (e.key === "Enter") $("blSet").click();
};
$("blSet").onclick = () => {
  const a = Math.floor(+$("blIn").value);
  if (a > 0) {
    S.bill.amt = a;
    $("blIn").value = "";
    save();
    billDraw();
  }
};
$("blScan").onclick = () =>
  scanLive(d => {
    const r = /^MARS\|PAY\|/.test(d) ? useCode(d) : { e: "Це не підтвердження оплати. Платник має показати QR з екрана «Сплачено»." };
    if (r.e) {
      $("blNote").textContent = r.e;
      tone(220, 0.2);
    }
  });
// поки рахунок відкрито, КПК щокілька секунд питає, чи прийшла оплата
let polBusy = false;
setInterval(async () => {
  if (polBusy || S.sim || $("bill").hidden || !S.bill || S.bill.paid || !navigator.onLine) return;
  polBusy = true;
  try {
    const key = GAME_KEY,
      g = GAME,
      r = await tblAsk(`${TABLE_URL}?top=1&cmd=1&game=${encodeURIComponent(g)}&id=${MY_ID}`);
    if (r.ok && r.cmds && r.cmds.length) await cmdPull(r.cmds, key, g);
  } catch {}
  polBusy = false;
}, 8000);

// ===== src/js/screens/money.js
// --- екран «Рахунок» ---
$("mPay").onclick = () => scanLive(d => scanIn(d));
$("mGet").onclick = () => billOpen(0, "");
$("mIdGo").onclick = () => {
  const v = shortOpen($("mId").value);
  $("mIdErr").textContent = "";
  if (v.e || !/^MARS\|/.test(v))
    return ($("mIdErr").textContent = v.e || "Введи ID (5 латинських літер і цифр) або код із екрана отримувача");
  $("mId").value = "";
  scanIn(v);
};
$("mPpl").onclick = e => {
  const b = e.target.closest("[data-pp]"),
    p = b && (S.ppl || []).find(x => x.id === b.dataset.pp);
  if (p) payOpen({ to: p.id, name: p.cs, amt: 0, bill: 0, what: "" });
};
$("mOut").onclick = e => {
  const b = e.target.closest("[data-ot]"),
    o = b && (S.outs || []).find(x => x.n === +b.dataset.ot);
  if (o) payShow(o);
};
// п'ять останніх і всі, що ще не дійшли
const outsList = () => (S.outs || []).filter((o, i) => i < 5 || !o.sent);
let mKey = "";
function drawMoney() {
  const k = JSON.stringify([S.ppl, outsList().map(o => [o.n, o.sent])]);
  if (k === mKey) return;
  mKey = k;
  const wait = (S.outs || []).filter(o => !o.sent).length;
  $("mPpl").innerHTML = (S.ppl || []).length
    ? `<div class="grp">Заплатити ще раз</div><div class="ppl">${S.ppl.map(p => `<button class="btn" type="button" data-pp="${esc(p.id)}">${esc(p.cs || p.id)}</button>`).join("")}</div>`
    : "";
  $("mOut").innerHTML = (S.outs || []).length
    ? `<div class="grp">Останні платежі${wait ? ` · чекають інтернету: ${wait}` : ""}</div>` +
      outsList()
        .map(
          o =>
            `<div class="tx" style="align-items:center"><span>${o.t} · ${o.amt} ₴ · ${esc(o.name || o.to)}<br><small style="color:${o.sent ? "var(--ok)" : "var(--or2)"}">${o.sent ? "надіслано через інтернет ✓" : "покажи QR отримувачу або дочекайся інтернету"}</small></span><button class="btn" type="button" data-ot="${o.n}" style="min-height:40px;padding:4px 12px">QR</button></div>`,
        )
        .join("")
    : "";
}

// ===== src/js/screens/summary.js
// ---------- підсумок ----------
const hm = sec => `${Math.floor(sec / 3600)}:${String(Math.floor((sec % 3600) / 60)).padStart(2, "0")}`;
const sumData = () => ({
  who: csName(),
  fac: S.faction,
  alive: S.st.aliveTotal,
  deaths: S.deaths,
  reanim: S.st.reanim,
  earned: S.st.earned,
  ach: Object.keys(S.ach).length,
  quests: Object.values(S.quests).filter(q => q.done).length,
  notes: noteN(),
});
let sumKey = "";
function drawSum() {
  const d = sumData(),
    row = (n, v) => `<span>${n}</span><b>${v}</b>`;
  put(
    "sum",
    row("Час живим", hm(d.alive)) +
      row("Смертей", d.deaths) +
      row("Піднімали напарники", d.reanim) +
      row("Зароблено", d.earned + " ₴") +
      row("Досягнень", `${d.ach} з ${ACH.length}`) +
      row("Завдань виконано", d.quests) +
      row("Записів знайдено", d.notes),
  );
  const k = [
    FACS.indexOf(d.fac),
    d.deaths,
    d.reanim,
    d.earned,
    d.quests,
    d.notes,
    Math.floor(d.alive / 60),
    Object.keys(S.ach).join("+") || "-",
    d.who,
  ].join(".");
  if (k !== sumKey) {
    sumKey = k;
    qrInto($("sumQr"), mk("SUM", `${MY_ID}.${k}`));
  }
}

// ===== src/js/screens/trader-scan.js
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

// ===== src/js/screens/profile.js
// ---------- профіль ----------
function drawProf() {
  const p = S.prof;
  const im = profImg(p);
  $("cardAva").style.backgroundImage = im ? `url("${im}")` : "";
  txt("cardName", csName());
  txt("cardFac", S.faction);
  txt("cardId", MY_ID);
  {
    const r = [S.leader ? "Лідер фракції" : cmdFac() ? "Заступник лідера" : "", isTr() ? "Торговець" : ""].filter(Boolean).join(" · "),
      e = $("cardEmb"),
      em = emblemImg();
    txt("cardRole", r);
    if (e.getAttribute("src") !== em) e.src = em;
  }
  const cr = (k, v) => (v ? `<div class="r${v.length < 24 ? " s" : ""}"><small>${k}</small><span>${esc(v)}</span></div>` : ""),
    mn = Math.floor((S.st.aliveTotal || 0) / 60),
    pc = S.lb && S.lb.me && S.lb.me.place;
  const sh = [
    ["journal", Object.values(S.quests).filter(q => q.done).length, "Завдання"],
    ["ach", `${Object.keys(S.ach).length}<i>/${achTotal()}</i>`, "Досягнення"],
    ["notes", noteN(), "Записи"],
    ["rate", myPts().total, pc ? "Рейтинг, #" + pc : "Рейтинг"],
    ["", mn < 60 ? mn + "<i> хв</i>" : Math.floor(mn / 60) + "<i> год</i> " + (mn % 60) + "<i> хв</i>", "Живий у Зоні"],
    ["", S.deaths || 0, "Смерті"],
  ]
    .map(([g, v, t]) =>
      g ? `<button type="button" data-go="${g}"><b>${v}</b><small>${t}</small></button>` : `<div><b>${v}</b><small>${t}</small></div>`,
    )
    .join("");
  if ($("cardSt").dataset.h !== sh) {
    put("cardSt", sh);
    $("cardSt").dataset.h = sh;
  }
  const ab = cr("Спеціалізація", p.spec) + cr("Легенда", p.bio);
  put(
    "cardRows",
    (ab ||
      `<div class="r"><span class="no">Про тебе поки нічого не записано. Додай спеціалізацію й легенду, їх побачать під час перевірки.</span></div>`) +
      cr("Де відродишся", S.faction === "Вільні" ? "На будь-якій базі, крім МСОП і Бандитів" : "База " + reviveWhere()),
  );
  avGrid(
    $("pfAvs"),
    () => (S.prof.avatar && !S.prof.photo ? S.prof.avatar : ""),
    id => {
      S.prof.avatar = id;
      S.prof.photo = "";
      save();
      draw();
    },
  );
  $("pfCs").disabled = false;
  txt(
    "pfLockNote",
    (p.old || []).length
      ? "Попередній позивний лишається поруч у лапках: «" + p.old[p.old.length - 1] + "»."
      : "Якщо змінити позивний, старий лишиться поруч у лапках.",
  );
}
function fillProf() {
  const p = S.prof;
  $("pfCs").value = p.cs;
  $("pfSpec").value = p.spec;
  $("pfBio").value = p.bio;
  $("pfCnt").textContent = p.bio.length + "/300";
}
$("pfBio").oninput = () => ($("pfCnt").textContent = $("pfBio").value.length + "/300");
$("pfSave").onclick = () => {
  $("pfOk").textContent = $("pfErr").textContent = "";
  const p = S.prof,
    cs = $("pfCs").value.trim().replace(/[|.]/g, "");
  if (cs.length < 2) return ($("pfErr").textContent = "Вкажи позивний (від 2 символів)");
  if (cs !== p.cs) {
    if (p.cs) {
      p.old = (p.old || []).concat(p.cs).slice(-5);
      log("Позивний змінено: «" + p.cs + "» → " + cs);
    }
    p.cs = cs;
    if (S.lb) {
      (S.lb.list || []).forEach(x => {
        if (x.id === MY_ID) x.cs = cs;
      });
      if (S.lb.me) S.lb.me.cs = cs;
    }
    setTimeout(() => netSync(true), 300);
  }
  p.locked = true;
  p.spec = $("pfSpec").value;
  p.bio = $("pfBio").value.trim();
  log("Профіль оновлено");
  save();
  fillProf();
  draw();
  $("pfOk").textContent = "Збережено";
};
$("photo").onchange = async e => {
  const f = e.target.files[0];
  if (!f) return;
  try {
    const img = await createImageBitmap(f),
      c = document.createElement("canvas"),
      sz = 200,
      k = Math.max(sz / img.width, sz / img.height);
    c.width = c.height = sz;
    c.getContext("2d").drawImage(img, (sz - img.width * k) / 2, (sz - img.height * k) / 2, img.width * k, img.height * k);
    S.prof.photo = c.toDataURL("image/jpeg", 0.8);
    save();
    draw();
  } catch {
    $("pfErr").textContent = "Не вдалося прочитати фото";
  }
  e.target.value = "";
};
$("photoDel").onclick = () => {
  S.prof.photo = "";
  save();
  draw();
};
const SPECS = [
  "Новачок",
  "Досвідчений сталкер",
  "Майстер",
  "Одинак",
  "Дослідник",
  "Торгаш",
  "Шукач артефактів",
  "Шукач пригод",
  "Доблісний воїн",
  "Корупціонер",
  "Штурмовик",
  "Снайпер",
  "Медик",
  "Провідник",
  "Барига",
];
$("regFac").innerHTML = FACS.map(x => `<option>${x}</option>`).join("");
$("regFac").value = S.faction || "Вільні";
["regSpec", "pfSpec"].forEach(id => {
  $(id).innerHTML = '<option value="">—</option>' + SPECS.map(x => `<option>${x}</option>`).join("");
});
fillProf();

// ===== src/js/screens/registration.js
// ---- реєстрація при першому вході ----
let regAv = "a1";
const regDraw = () =>
  avGrid(
    $("regAvs"),
    () => regAv,
    id => {
      regAv = id;
    },
  );
regDraw();
$("regBio").oninput = () => ($("regCnt").textContent = $("regBio").value.length + "/300");
$("regGo").onclick = () => {
  const cs = $("regCs").value.trim().replace(/[|.]/g, "");
  if (!packLoaded) return ($("regErr").textContent = "Спершу завантаж матеріали гри (потрібен інтернет)");
  if (cs.length < 2) return ($("regErr").textContent = "Вкажи позивний (від 2 символів)");
  const p = S.prof;
  p.cs = cs;
  p.spec = $("regSpec").value;
  p.bio = $("regBio").value.trim();
  p.avatar = regAv;
  p.photo = "";
  p.locked = true;
  p.reg = true;
  if (FACS.includes($("regFac").value)) {
    S.faction = $("regFac").value;
    findTone();
  }
  log("Реєстрація завершена");
  save();
  fillProf();
  draw();
  tab("state");
};

// ===== src/js/screens/killed.js
// ---------- «Мене вбили» (кулі датчик не бачить — гравець тисне сам) ----------
$("killed").onclick = () => {
  if (S.dead) return;
  unlock();
  $("killAsk").hidden = false;
};
$("killNo").onclick = () => {
  $("killAsk").hidden = true;
};
$("killYes").onclick = () => {
  $("killAsk").hidden = true;
  if (S.dead) return;
  S.hp = 0;
  die("Убитий у бою");
  save();
  draw();
};

// ===== src/js/screens/suit.js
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

// ===== src/js/screens/map.js
// ---------- мапа полігону ----------
// Аркуш 1000 × 1500 одиниць. Квадрат сітки — 50 м. Точки баз, торговців, укриттів, зон і завдань з'являться на мапі, щойно матимуть x та y.
const MAP_IMG = "img/map.webp";
const MG = { x: 60.5, y: 6, s: 32.71, c: 28, r: 44 },
  M_PER = 50 / MG.s; // початок сітки, крок, стовпці, рядки; метрів в одиниці
const mCol = i => "АБВГҐДЕЄЖЗИІЇЙКЛМНОПРСТУФХЦЧ"[i] || "";
const cellOf = (x, y) => {
  const c = Math.floor((x - MG.x) / MG.s),
    r = Math.floor((y - MG.y) / MG.s);
  return c < 0 || r < 0 || c >= MG.c || r >= MG.r ? "" : mCol(c) + String(r + 1).padStart(2, "0");
};
const MAP = {
  bases: [
    { f: "Вільні", n: "Маяк — база Вільних" },
    { f: "Долг", n: "База Долгу" },
    { f: "Воля", n: "База Волі" },
    { f: "МСОП", n: "База МСОП" },
    { f: "Бандити", n: "База Бандитів" },
  ],
  traders: [
    { id: "T1", n: "Торговець" },
    { id: "T2", n: "Торговець" },
  ],
  shelters: [{ n: "Укриття — підвал школи" }, { n: "Укриття — бункер" }, { n: "Укриття — насосна" }],
  zones: [],
  qpts: {},
};
// ---- положення гравця: лише якщо воно відоме. Без GPS (РЕБ, глушилка, немає сигналу) мапа й мітки працюють, а позначки «Ти» немає.
// Прив'язка GPS до мапи: MAP.geo = { a: [широта, довгота, x, y], b: [широта, довгота, x, y] } — дві контрольні точки полігону (поки не задано).
const gps = { ok: false, x: 0, y: 0, acc: 0, t: 0, err: "" };
let gpsId = null;
function gpsProject(la, lo) {
  const g = MAP.geo;
  if (!g) return null;
  const [la1, lo1, x1, y1] = g.a,
    [la2, lo2, x2, y2] = g.b;
  if (la1 === la2 || lo1 === lo2) return null;
  return [x1 + ((lo - lo1) * (x2 - x1)) / (lo2 - lo1), y1 + ((la - la1) * (y2 - y1)) / (la2 - la1)];
}
function gpsOn() {
  if (gpsId !== null || !navigator.geolocation) {
    if (!navigator.geolocation) gps.err = "GPS недоступний";
    return;
  }
  try {
    gpsId = navigator.geolocation.watchPosition(
      p => {
        const c = p.coords,
          q = gpsProject(c.latitude, c.longitude);
        if (c.accuracy > 60) {
          gps.ok = false;
          gps.err = "слабкий сигнал GPS (±" + Math.round(c.accuracy) + " м)";
        } else if (!q) {
          gps.ok = false;
          gps.err = "мапу ще не прив'язано до GPS";
        } else {
          gps.ok = true;
          gps.x = q[0];
          gps.y = q[1];
          gps.acc = c.accuracy;
          gps.t = Date.now();
          gps.err = "";
        }
        if (mapOn()) drawMap(true);
      },
      e => {
        gps.ok = false;
        gps.err = e.code === 1 ? "доступ до GPS заборонено" : "GPS не відповідає";
        if (mapOn()) drawMap(true);
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 },
    );
  } catch {
    gps.err = "GPS недоступний";
  }
}
function gpsOff() {
  if (gpsId !== null) {
    try {
      navigator.geolocation.clearWatch(gpsId);
    } catch {}
    gpsId = null;
  }
}
const mePos = () => {
  if (gps.ok && Date.now() - gps.t < 20000) return [gps.x, gps.y];
  return null;
};
const MK = {
  stash: ["Сховок", "#8f86ff"],
  danger: ["Небезпека", "#e0412f"],
  enemy: ["Ворог", "#ff7a3a"],
  point: ["Точка", "#4fd0c0"],
  anom: ["Аномалія", "#59b8ff"],
  rad: ["Радіація", "#e3cf3f"],
  mut: ["Мутант", "#86c65e"],
}; // нові види лише в кінець: у QR міток іде номер
function mkIcon(m, k) {
  const [x, y] = [m.x, m.y],
    c = (MK[m.t] || MK.point)[1],
    r = 14 * k;
  if (m.ord && m.t === "point")
    return `<circle cx="${x}" cy="${y}" r="${16 * k}" fill="#16130f" stroke="#fff" stroke-width="${2.4 * k}"/><path d="M${x - 5 * k} ${y + 9 * k}V${y - 9 * k}" stroke="#fff" stroke-width="${2.2 * k}" stroke-linecap="round"/><path d="M${x - 5 * k} ${y - 8.5 * k}L${x + 8 * k} ${y - 4 * k}L${x - 5 * k} ${y + 0.5 * k}Z" fill="#fff"/>`;
  if (m.t === "stash")
    return `<circle cx="${x}" cy="${y}" r="${r}" fill="#1a1530" stroke="${c}" stroke-width="${2.4 * k}"/><path d="M${x} ${y - 9 * k}L${x - 4 * k} ${y - 2 * k}H${x + 4 * k}ZM${x - 4.5 * k} ${y - k}L${x - 8.5 * k} ${y + 6 * k}H${x - 0.5 * k}ZM${x + 4.5 * k} ${y - k}L${x + 0.5 * k} ${y + 6 * k}H${x + 8.5 * k}Z" fill="${c}"/>`;
  if (m.t === "danger")
    return `<path d="M${x} ${y - r}L${x + r} ${y + r * 0.8}H${x - r}Z" fill="#2a0f0c" stroke="${c}" stroke-width="${2.4 * k}" stroke-linejoin="round"/><path d="M${x} ${y - 5 * k}V${y + 3 * k}" stroke="${c}" stroke-width="${2.6 * k}"/><circle cx="${x}" cy="${y + 8 * k}" r="${1.6 * k}" fill="${c}"/>`;
  if (m.t === "enemy")
    return `<circle cx="${x}" cy="${y}" r="${r}" fill="#2a1408" stroke="${c}" stroke-width="${2.4 * k}"/><path d="M${x - 6 * k} ${y - 6 * k}L${x + 6 * k} ${y + 6 * k}M${x + 6 * k} ${y - 6 * k}L${x - 6 * k} ${y + 6 * k}" stroke="${c}" stroke-width="${2.6 * k}"/>`;
  const ring = f => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" stroke="${c}" stroke-width="${2.4 * k}"/>`,
    at = b => `<g transform="translate(${x} ${y}) scale(${k})" fill="${c}">${b}</g>`;
  if (m.t === "anom") return ring("#0c1d2c") + at('<path d="M2-9.500L-6 1.500h4.600L-3 9.500 6-2H1.200z"/>');
  if (m.t === "rad")
    return (
      ring("#262208") +
      at(
        [0, 120, 240]
          .map(
            a =>
              `<path transform="rotate(${a})" d="M-1.600-2.800L-4.700-8.100A9.400 9.400 0 0 1 4.700-8.100L1.600-2.800A3.200 3.200 0 0 0-1.600-2.800z"/>`,
          )
          .join("") + '<circle r="1.900"/>',
      )
    );
  if (m.t === "mut")
    return (
      ring("#13210c") +
      at(
        '<path d="M-6-8.500C-3.500-4.500-4.500 2-7 6.500-1.800 3-1.500-4-6-8.500zM.8-9.500C3 -4.500 2 3-1.200 8.500 4.500 4 5-4.500.8-9.500zM6.500-7C8-3 7 2 4.300 6 8.800 3 9.500-3 6.500-7z"/>',
      )
    );
  return `<circle cx="${x}" cy="${y}" r="${r}" fill="#0b2420" stroke="${c}" stroke-width="${2.4 * k}"/><circle cx="${x}" cy="${y}" r="${4.5 * k}" fill="${c}"/>`;
}
function markAdd(x, y, t) {
  const m = { id: Date.now().toString(36), t: t || "stash", x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, n: "" };
  (S.marks = S.marks || []).push(m);
  save();
  drawMap(true);
  return m;
}

// ===== src/js/screens/map-shared.js
// ---------- спільна мапа: організатор малює будинки й мітки, публікує підписану версію, КПК гравців завантажують її й зберігають ----------
// S.map — опублікована (в усіх), S.mapD — чернетка організатора. b: будинки (центр, розмір, кут), k: мітки для всіх.
let mEd = false,
  mDrag = false,
  mapFt = 0,
  mPick = null, // лідер ставить мітки завдання: [[вид, x, y], …]
  mRul = null,
  mapGo = () => {};
const mapAll = () => (S.map && S.map.v >= MAP_BASE.v ? S.map : MAP_BASE); // мапа для всіх: опублікована або вшита, що новіша
const mapCur = () => (S.mapD && isOrg() ? S.mapD : mapAll());
const mDraft = () => S.mapD || (S.mapD = JSON.parse(JSON.stringify(mapAll())));
const mId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
let md = null,
  mNoteT = 0,
  mNoteQ = 0;
const mMsg = t => {
  $("mapNote").textContent = t;
  mNoteT = Date.now();
  clearTimeout(mNoteQ);
  mNoteQ = setTimeout(() => {
    mNoteT = 0;
    if (mapOn() && !md) drawCur();
  }, 5000);
}; // повідомлення тримається 5 с, потім знову звичайна підказка
const mItem = () => {
  if (!mSel) return null;
  const t = mSel[0],
    id = mSel.slice(2),
    L = t === "k" ? S.marks || [] : t === "K" ? mapCur().k : t === "B" ? mapCur().b : null,
    o = L && L.find(q => q.id === id);
  return o ? { t, o, L } : null;
};
function mSave(t) {
  if (t !== "k") mDraft().dirty = true;
  save();
}
function mapRaw(v) {
  const D = mDraft(),
    r = Math.round,
    T = Object.keys(MK);
  return cmdMake({
    t: "M",
    v,
    b: D.b.map(o => [r(o.x), r(o.y), r(o.w), r(o.h), r(o.r)].concat(o.n ? [o.n] : [])),
    k: D.k.map(o => [T.indexOf(o.t), r(o.x), r(o.y)].concat(o.n ? [o.n] : [])),
  });
}
function mapTake(c) {
  if (!Array.isArray(c.b) || !Array.isArray(c.k) || !(c.v > 0)) return "bad";
  if (c.v <= mapAll().v) return "old";
  const T = Object.keys(MK),
    N = q => Number(q) || 0,
    X = q => String(q || "").slice(0, 24);
  S.map = {
    v: c.v,
    b: c.b.slice(0, 400).map((o, i) => ({ id: "b" + i, x: N(o[0]), y: N(o[1]), w: N(o[2]), h: N(o[3]), r: N(o[4]), n: X(o[5]) })),
    k: c.k.slice(0, 400).map((o, i) => ({ id: "m" + i, t: T[o[0]] || "point", x: N(o[1]), y: N(o[2]), n: X(o[3]) })),
  };
  if (S.mapD && !S.mapD.dirty && !mEd) S.mapD = null;
  save();
  if (mapOn()) drawMap(true);
  return "ok";
}
const mapUrl = () => `${TABLE_URL}?cfg=1&game=${encodeURIComponent(GAME + "#map")}&t=${Date.now()}`;
async function mapFetch() {
  if (!navigator.onLine || S.sim) return;
  mapFt = Date.now();
  try {
    const r = await (await fetch(mapUrl())).json();
    if (!r.ok || !r.cfg || !r.cfg.raw || r.cfg.v <= mapAll().v) return;
    const c = await cmdOpen(String(r.cfg.raw));
    if (c && c.t === "M" && mapTake(c) === "ok") log("Мапу полігону оновлено");
  } catch {}
}
setTimeout(mapFetch, 3500);
setInterval(mapFetch, STAT_MS);
async function mapPub() {
  const key = GAME_KEY;
  if (!navigator.onLine) return mMsg("Немає інтернету. Чернетку збережено, опублікуй пізніше або покажи QR");
  mMsg("Публікую…");
  $("medPub").disabled = true;
  try {
    const v = Date.now(),
      raw = await mapRaw(v),
      game = GAME + "#map";
    if (raw.length > 8600) {
      mMsg("Забагато об'єктів для однієї мапи: прибери зайві або скороти назви");
      return;
    }
    const D = mDraft(),
      was = JSON.stringify([D.b, D.k]),
      cfg = { v, raw },
      sig = await hmac16(key, "cfg:" + game + "|" + JSON.stringify(cfg));
    await fetch(TABLE_URL, { method: "POST", body: JSON.stringify({ cfg, game, sig }) });
    const r = await (await fetch(mapUrl())).json();
    if (!r.ok || !r.cfg || r.cfg.v !== v || r.cfg.raw !== raw) {
      mMsg("Не підтвердилось: таблиця не зберегла мапу. Спробуй ще раз");
      return;
    }
    mapTake(await cmdOpen(raw));
    if (JSON.stringify([D.b, D.k]) === was) D.dirty = false;
    D.v = v;
    save();
    drawMap(true);
    mMsg("Опубліковано. Гравці отримають мапу, коли відкриють КПК з інтернетом");
  } catch {
    mMsg("Не вдалося опублікувати. Чернетку збережено, спробуй ще раз");
  } finally {
    $("medPub").disabled = false;
  }
}

// ===== src/js/screens/map-marks.js
// ---------- мітки гравця → лідеру його фракції, через QR без інтернету ----------
// MARS|MRK|ID~номер фракції~позивний~мітка;мітка…  мітка: номер вигляду,x,y,назва. Забагато на один код — кілька кодів, кожен діє сам.
const mkPl = n =>
  n + (n % 10 === 1 && n % 100 !== 11 ? " мітка" : n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? " мітки" : " міток");
const mkCln = t =>
  String(t || "")
    .replace(/[|~;,\n]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
const marksOwn = () => (S.marks || []).filter(m => !m.by && !m.ord);
function marksCodes(kind = "MRK", src = marksOwn()) {
  const T = Object.keys(MK),
    head = `${MY_ID}~${Math.max(0, FACS.indexOf(S.faction))}~${mkCln(S.prof.cs).slice(0, 20)}~`,
    len = q => new TextEncoder().encode(q).length,
    out = [];
  let l = [];
  for (const m of src) {
    const c = `${T.indexOf(m.t)},${Math.round(m.x)},${Math.round(m.y)},${mkCln(m.n)}`;
    if (l.length && len(head + l.join(";") + c) > 260) {
      out.push(l);
      l = [];
    }
    l.push(c);
  }
  if (l.length) out.push(l);
  return out.map(q => ({ n: q.length, raw: mk(kind, head + q.join(";")) }));
}
function marksTake(id, map) {
  const [pid, f, cs, body] = id.split("~"),
    fac = FACS[+f];
  if (!body) return { e: "Мітки пошкоджено" };
  if (pid === MY_ID) return { e: map ? "Це твоя власна мапа. Її сканують бійці" : "Це твої власні мітки. Їх сканує лідер" };
  if (map) {
    if (!fac || S.faction !== fac) return { e: `Це мапа іншої фракції (${fac || "невідома"})` };
  } else {
    if (!cmdFac()) return { e: "Мітки гравця може прийняти лише лідер його фракції або заступник" };
    if (cmdFac() !== fac) return { e: `Цей гравець не з твоєї фракції (${fac || "невідома"})` };
    sqAdd(pid, cs);
  }
  const T = Object.keys(MK),
    L = (S.marks = S.marks || []),
    who = cs || pid;
  let add = 0,
    all = 0;
  for (const q of body.split(";")) {
    const [t, x, y, n] = q.split(","),
      X = +x,
      Y = +y;
    if (!T[+t] || !(X >= 0 && X <= 1000 && Y >= 0 && Y <= 1500)) continue;
    all++;
    const o = L.find(m => m.from === pid && Math.round(m.x) === X && Math.round(m.y) === Y);
    if (!o && map && L.some(m => Math.round(m.x) === X && Math.round(m.y) === Y && m.t === T[+t])) continue;
    if (o) {
      o.t = T[+t];
      if (n) o.n = n.slice(0, 24);
      continue;
    }
    L.push({ id: mId(), t: T[+t], x: X, y: Y, n: (n || "").slice(0, 24), by: who, from: pid, at: hhmm() });
    add++;
  }
  if (!all) return { e: "Мітки пошкоджено" };
  const m = add ? `${who}: на мапу додано ${mkPl(add)}` : `${who}: ці мітки вже є на твоїй мапі`;
  if (add) log("Отримано мітки. " + m);
  layers.marks = 1;
  document.querySelector('#layers [data-l="marks"]').classList.add("on");
  mSel = mCur = null;
  save();
  draw();
  tab("map");
  mMsg(m);
  return { ok: m };
}
// вікно з одним або кількома QR: заголовок, рядок під ним, пояснення
let qrC = [],
  qrI = 0,
  qrO = {};
function qrDraw() {
  const c = qrC[qrI],
    many = qrC.length > 1;
  $("mrkH").textContent = qrO.h;
  $("mrkT").textContent = (c.n ? mkPl(c.n) : qrO.t || "") + (many ? ` · код ${qrI + 1} з ${qrC.length}` : "");
  $("mrkN").textContent = qrO.n + (many ? " Треба відсканувати всі коди." : "");
  $("mrkNx").hidden = !many;
  qrInto($("mrkQr"), c.raw);
}
function qrShow(o, codes) {
  qrO = o;
  qrC = codes;
  qrI = 0;
  qrDraw();
  $("mrkBox").hidden = false;
  return o;
}
$("mkSend").onclick = () => {
  if (!S.faction || S.faction === "Вільні") return mMsg("Ти ще не у фракції, тому лідера немає");
  const C = marksCodes();
  if (C.length) qrShow({ h: "Мітки для лідера", n: "Лідер відкриває «Профіль» → «Сканувати», і мітки з'являються на його мапі." }, C);
};
$("mrkNx").onclick = () => {
  qrI = (qrI + 1) % qrC.length;
  qrDraw();
};
$("mrkOk").onclick = () => {
  $("mrkBox").hidden = true;
};

// ===== src/js/screens/map-view.js
const mv = { x: 0, y: 0, w: 0, h: 0, el: 390, eh: 600 },
  layers = { base: 1, trade: 1, shelter: 1, quest: 1, zone: 1, marks: 1 };
let mCur = null,
  mapHold = 0,
  mr = 0,
  mLk = "",
  mapKey = "",
  mSel = null;
// завдання, яке гравець сам обрав кнопкою «Відстежувати»; лише воно пульсує на мапі
const trackedQuest = () => (taskAct().includes(S.trk) ? S.trk : "");
// Вигляд мапи: центр екрана (mv.x + w/2, mv.y + h/2), ширина mv.w і поворот mr навколо центра.
const rotV = (x, y, a) => {
  const r = (a * Math.PI) / 180,
    c = Math.cos(r),
    q = Math.sin(r);
  return [x * c - y * q, x * q + y * c];
};
const mCtr = () => [mv.x + mv.w / 2, mv.y + mv.h / 2];
const toView = (x, y) => {
  const [cx, cy] = mCtr(),
    [u, v] = rotV(x - cx, y - cy, mr);
  return [cx + u, cy + v];
};
const upr = o => `transform="rotate(${-mr} ${o.x} ${o.y})"`; // значки й написи лишаються рівними
function setVB() {
  const el = $("mapSvg"),
    W = el.clientWidth,
    H = el.clientHeight;
  if (W && H) {
    mv.el = W;
    mv.eh = H;
  }
  const a = mv.eh / mv.el,
    cs = Math.abs(Math.cos((mr * Math.PI) / 180)),
    sn = Math.abs(Math.sin((mr * Math.PI) / 180)),
    full = Math.max(1000 * cs + 1500 * sn, (1500 * cs + 1000 * sn) / a);
  if (!mv.w) {
    mv.w = 1000;
    mv.y = (1500 - 1000 * a) / 2;
  }
  mv.w = Math.max(180, Math.min(full, mv.w));
  mv.h = mv.w * a;
  const fit = (v, len, max, pad) => (len >= max ? (max - len) / 2 : Math.max(-pad, Math.min(max + pad - len, v))),
    pd = mv.w < 990 ? mv.w * 0.12 : 0;
  if (!mr) {
    mv.x = fit(mv.x, mv.w, 1000, pd);
    mv.y = fit(mv.y, mv.h, 1500, pd);
  } else {
    const all = mv.w > full - 1,
      lim = (c, m) => (all ? m / 2 : Math.max(0, Math.min(m, c)));
    const [cx, cy] = mCtr();
    mv.x = lim(cx, 1000) - mv.w / 2;
    mv.y = lim(cy, 1500) - mv.h / 2;
  }
  el.setAttribute("viewBox", `${mv.x} ${mv.y} ${mv.w} ${mv.h}`);
  const [cx, cy] = mCtr();
  $("mRot").setAttribute("transform", mr ? `rotate(${mr} ${cx} ${cy})` : "");
  $("mzN").hidden = !mr;
  $("mzN").firstElementChild.style.transform = `rotate(${mr}deg)`;
  mapEdge();
}
// літери й цифри квадратів завжди видно біля краю екрана
function mapEdge() {
  const k = mv.w / mv.el,
    st = MG.s / k < 15 ? 2 : 1,
    sz = Math.min(13, Math.max(9, (MG.s / k) * 0.5)),
    key = [k.toFixed(4), st].join();
  if (key !== mLk) {
    mLk = key;
    const t = (v, i) =>
      `<text data-i="${i}" font-size="${sz * k}" stroke-width="${3 * k}" fill="#d9cdb4" font-family="Oswald,sans-serif" text-anchor="middle">${v}</text>`;
    let r = "",
      c = "";
    for (let i = 0; i < MG.r; i += st) r += t(String(i + 1).padStart(2, "0"), i);
    for (let i = 0; i < MG.c; i += st) c += t(mCol(i), i);
    $("mLbl").innerHTML = `<g>${r}</g><g>${c}</g>`;
  }
  // кінець рядка чи стовпця, обрізаний краєм екрана
  const x0 = mv.x + 11 * k,
    x1 = mv.x + mv.w - 11 * k,
    y0 = mv.y + 8 * k,
    y1 = mv.y + mv.h - 9 * k,
    X1 = MG.x + MG.c * MG.s,
    Y1 = MG.y + MG.r * MG.s;
  const end = (a, b) => {
    const [ax, ay] = toView(...a),
      [bx, by] = toView(...b),
      dx = bx - ax,
      dy = by - ay;
    let t0 = 0,
      t1 = 1;
    for (const [p, q] of [
      [-dx, ax - x0],
      [dx, x1 - ax],
      [-dy, ay - y0],
      [dy, y1 - ay],
    ]) {
      if (Math.abs(p) < 1e-9) {
        if (q < 0) return null;
      } else {
        const r = q / p;
        if (p < 0) t0 = Math.max(t0, r);
        else t1 = Math.min(t1, r);
      }
    }
    return t0 > t1 ? null : [ax + dx * t0, ay + dy * t0];
  };
  const [r, c] = $("mLbl").children,
    seen = [],
    set = (t, p) => {
      t.style.display = p ? "" : "none";
      if (p) {
        t.setAttribute("x", p[0]);
        t.setAttribute("y", p[1] + sz * 0.36 * k);
      }
    };
  for (const t of c.children) {
    const x = MG.x + (+t.dataset.i + 0.5) * MG.s,
      p = end([x, Y1 + 9 * k], [x, MG.y]);
    if (p) seen.push(p);
    set(t, p);
  }
  for (const t of r.children) {
    const y = MG.y + (+t.dataset.i + 0.5) * MG.s,
      p = end([MG.x - 11 * k, y], [X1, y]);
    set(t, p && seen.every(q => Math.hypot(q[0] - p[0], q[1] - p[1]) > 15 * k) ? p : null);
  }
}
{
  let g = "";
  for (let i = 0; i <= MG.c; i++) g += `M${MG.x + i * MG.s} ${MG.y}V${MG.y + MG.r * MG.s}`;
  for (let i = 0; i <= MG.r; i++) g += `M${MG.x} ${MG.y + i * MG.s}H${MG.x + MG.c * MG.s}`;
  $("mBg").innerHTML =
    `<defs><pattern id="hA" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="14" height="14" fill="#ef8f2210"/><line x1="0" y1="0" x2="0" y2="14" stroke="#ef8f2240" stroke-width="4"/></pattern><pattern id="hR" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><rect width="14" height="14" fill="#d6c13a10"/><line x1="0" y1="0" x2="0" y2="14" stroke="#d6c13a40" stroke-width="4"/></pattern>
    <clipPath id="mClip"><path clip-rule="evenodd" d="M0 0H1000V1500H0ZM594 14H1000V138H594ZM184 1350H404V1438H184Z"/></clipPath></defs><image href="${MAP_IMG}" width="1000" height="1500" preserveAspectRatio="none"/><path clip-path="url(#mClip)" d="${g}" fill="none" stroke="#efe3c8" stroke-opacity=".3" stroke-width="1" vector-effect="non-scaling-stroke"/>`;
}
function drawCur() {
  const k = mv.w / mv.el;
  $("mCur").innerHTML = mCur
    ? `<g transform="translate(${mCur[0]} ${mCur[1]}) rotate(${-mr}) scale(${k})" fill="none" stroke-linecap="round">${[
        ["#0b0a09", 5, 0.75],
        ["#fff", 1.9, 0.95],
      ]
        .map(
          ([c, w, o]) =>
            `<path d="M0-23V-7M0 23V7M-23 0H-7M23 0H7M-13.5 0A13.5 13.5 0 0 1 13.5 0A13.5 13.5 0 0 1-13.5 0" stroke="${c}" stroke-width="${w}" stroke-opacity="${o}"/><circle r="${w > 3 ? 3.4 : 1.9}" fill="${c}"/>`,
        )
        .join("")}</g>`
    : "";
  const c = mCur && cellOf(...mCur);
  if (mRul) {
    const d = ruLen(),
      n = mRul.length;
    $("mapNote").textContent = n < 2 ? (n ? "Торкнись другої точки" : "Лінійка: торкнись першої точки") : `Відстань: ${ruTx(d)}`;
    $("mapNote").classList.toggle("big", n > 1);
    return;
  }
  $("mapNote").classList.remove("big");
  if (!mCur && Date.now() - mNoteT < 5000) return;
  $("mapNote").textContent = mCur
    ? c
      ? "Квадрат " + c
      : "Поза сіткою"
    : mPick
      ? "Вибери вид мітки й торкнись місця"
      : mEd
        ? "Редактор: будинки й мітки побачать усі гравці"
        : "Затисни місце, щоб поставити мітку";
}
const ruSeg = i => Math.hypot(mRul[i][0] - mRul[i - 1][0], mRul[i][1] - mRul[i - 1][1]) * M_PER,
  ruLen = () => mRul.reduce((q, _, i) => (i ? q + ruSeg(i) : 0), 0),
  ruTx = d => Math.round(d) + " м";
function drawMap(force) {
  setVB();
  const org = isOrg();
  if (!org) mEd = false;
  $("mzEd").hidden = !org || mEd;
  $("mkHouse").hidden = $("medBar").hidden = !mEd;
  $("mzRu").hidden = mEd || !!mPick;
  $("mzRu").classList.toggle("me", !!mRul);
  $("ruBar").hidden = !mRul;
  $("ruBk").disabled = $("ruCl").disabled = !mRul || !mRul.length;
  $("layers").hidden = mEd || !!mPick || !!mRul;
  $("mkBar").hidden = !mEd || !!mPick || !!mRul;
  $("pickBar").hidden = $("pickTy").hidden = !mPick;
  if (mPick || mRul) $("mzEd").hidden = true;
  $("mkSend").hidden = !!S.leader || !marksOwn().length;
  document.querySelector(".mapwrap").classList.toggle("ed", mEd);
  $("medPub").textContent = S.mapD && S.mapD.dirty ? "Опублікувати" : "Опубліковано ✓";
  const MC = mapCur();

  const pp = mePos(),
    [px, py] = pp || [0, 0],
    tq = trackedQuest(),
    key = [
      pp ? px : "-",
      pp ? py : "-",
      JSON.stringify(S.marks || []),
      gps.err,
      gps.ok,
      tq,
      tq && S.quests[tq] && S.quests[tq].step,
      S.faction,
      JSON.stringify(layers),
      mSel,
      mv.el,
      mv.eh,
      JSON.stringify(MC),
      JSON.stringify(mPick),
      mEd,
      mr,
    ].join("|");
  if (!force && (key === mapKey || document.activeElement === $("mkName") || (mapKey === "·" && mSel))) return;
  mapKey = key;
  const k = mv.w / mv.el,
    T = (x, y, t, c = "#cfc8bc", sz = 22) =>
      `<text x="${x}" y="${y}" fill="${c}" stroke-width="${3 * k}" font-size="${Math.min(sz, 15) * k}" font-family="Oswald,sans-serif" text-anchor="middle">${t}</text>`;
  let g = "",
    gn = "";
  const ring = (id, m) =>
    mSel === id
      ? `<circle cx="${m.x}" cy="${m.y}" r="${22 * k}" fill="none" stroke="#fff" stroke-width="${2 * k}" stroke-dasharray="${5 * k} ${3 * k}"/>`
      : "";
  MC.b.forEach(o => {
    const on = mEd && mSel === "B:" + o.id,
      w = o.w / 2,
      h = o.h / 2,
      L = o.w >= o.h,
      a = ((o.r + mr) * Math.PI) / 180;
    g += `<g class="bld" transform="translate(${o.x} ${o.y}) rotate(${o.r})"><rect x="${-w}" y="${-h}" width="${o.w}" height="${o.h}" fill="#4a4741" stroke="${on ? "#ffb347" : "#e6dcc6"}" stroke-width="${(on ? 2.4 : 1.4) * k}"/><path d="${L ? `M${-w} 0H${w}` : `M0 ${-h}V${h}`}" stroke="#1b1a18" stroke-width="${1.2 * k}"/>${on ? `<path d="M0 ${-h}V${-h - 22 * k}" stroke="#ffb347" stroke-width="${1.6 * k}"/><circle cy="${-h - 30 * k}" r="${10 * k}" fill="#16130f" stroke="#ffb347" stroke-width="${2 * k}"/><path d="M${-4.5 * k} ${-h - 28 * k}A${5 * k} ${5 * k} 0 1 1 ${4 * k} ${-h - 27 * k}" fill="none" stroke="#ffb347" stroke-width="${1.8 * k}"/><rect x="${w + 4 * k}" y="${h + 4 * k}" width="${17 * k}" height="${17 * k}" fill="#ffb347" stroke="#16130f" stroke-width="${1.5 * k}"/>` : ""}</g>`;
    if (o.n)
      gn +=
        `<g ${upr(o)}>` +
        T(o.x, o.y + (Math.abs(o.h * Math.cos(a)) + Math.abs(o.w * Math.sin(a))) / 2 + 14 * k, esc(o.n), "#ffe2ad", 13) +
        "</g>";
  });
  g += gn;
  if (layers.zone)
    for (const z of MAP.zones)
      if (z.x)
        g +=
          `<circle cx="${z.x}" cy="${z.y}" r="${z.r}" fill="url(#${z.t === "rad" ? "hR" : "hA"})" stroke="${z.t === "rad" ? "#d6c13a66" : "#ef8f2266"}" stroke-dasharray="8 6" stroke-width="2" data-m="z:${z.n}"/>` +
          T(z.x, z.y + z.r + 26 * k, z.n, z.t === "rad" ? "#d6c13a" : "#ef8f22", 18);
  if (layers.shelter)
    MAP.shelters.forEach((h, i) => {
      if (!h.x) return;
      g += `<g data-m="s:${i}" ${upr(h)}><rect x="${h.x - 14 * k}" y="${h.y - 14 * k}" width="${28 * k}" height="${28 * k}" fill="#0e0c0b" stroke="#7fb85a" stroke-width="${2.5 * k}"/>${T(h.x, h.y + 7 * k, "У", "#7fb85a", 18)}</g>`;
    });
  if (layers.base)
    MAP.bases.forEach((b, i) => {
      if (!b.x) return;
      const ok = canBase(b.f),
        c = ok ? "#7fb85a" : b.f === "МСОП" ? "#e0412f" : "#8b8378",
        s2 = 24 * k;
      g += `<g data-m="b:${i}" ${upr(b)}><rect x="${b.x - s2}" y="${b.y - s2}" width="${s2 * 2}" height="${s2 * 2}" transform="rotate(45 ${b.x} ${b.y})" fill="#16130f" stroke="${c}" stroke-width="${3 * k}"/>${T(b.x, b.y + 8 * k, b.f[0], c, 22)}${T(b.x, b.y + 54 * k, b.n.replace(" — база Вільних", ""), "#cfc8bc", 17)}</g>`;
    });
  if (layers.trade)
    MAP.traders.forEach((t, i) => {
      if (!t.x) return;
      g += `<g data-m="t:${i}" ${upr(t)}><circle cx="${t.x}" cy="${t.y}" r="${13 * k}" fill="#ef8f22" stroke="#16130f" stroke-width="${2 * k}"/>${T(t.x, t.y + 6 * k, "₴", "#16130f", 16)}</g>`;
    });
  if (layers.quest && tq) {
    const p = taskPt(tq);
    const q = k * Math.max(0.5, Math.min(1, 0.5 + (1000 / mv.w - 1) * 0.25));
    if (p)
      g += `<g data-m="q:${tq}" ${upr({ x: p[0], y: p[1] })}>${taskPulse(p[0], p[1], q)}${taskDot(tq, p, q)}${T(p[0], p[1] - 42 * q, "◆ " + p[2], "#ffb347", 18)}</g>`;
  }
  if (layers.marks || mEd)
    MC.k.forEach(m => {
      g += `<g ${upr(m)}>${ring("K:" + m.id, m)}<circle cx="${m.x}" cy="${m.y}" r="${17.5 * k}" fill="#16130f" stroke="#ffcf5c" stroke-width="${2 * k}"/>${mkIcon(m, k * 0.8)}${T(m.x, m.y + 33 * k, esc(m.n || (MK[m.t] || MK.point)[0]), "#ffe2ad", 14)}</g>`;
    });
  if (layers.marks && !mEd)
    (S.marks || []).forEach(m => {
      if (m.ord && (S.orders || {})[m.ord] && !ordMine(m.ord)) return; // завдання колишньої фракції
      if (layers.quest && m.ord && m.ord === tq && m.n) return; // головну мітку відстежуваного вже намальовано вище
      g += `<g ${upr(m)}>${ring("k:" + m.id, m)}${mkIcon(m, k)}${T(m.x, m.y + 30 * k, esc(m.n || (MK[m.t] || MK.point)[0]), "#fff", 14)}</g>`;
    });
  (mPick || []).forEach(([t, x, y]) => {
    g += `<g ${upr({ x, y })}>${mkIcon({ x, y, t: Object.keys(MK)[t] }, k * 1.15)}${T(x, y + 33 * k, mkN(t), "#fff", 14)}</g>`;
  });
  if (pp)
    g += `<g data-m="me" ${upr({ x: px, y: py })}><circle cx="${px}" cy="${py}" r="${40 * k}" fill="#4aa3ff18"/><circle cx="${px}" cy="${py}" r="${11 * k}" fill="#4aa3ff" stroke="#fff" stroke-width="${3 * k}"/>${T(px, py - 22 * k, "Ти", "#9ccfff", 16)}</g>`;
  if (mRul && mRul.length) {
    const L = "M" + mRul.map(p => p[0] + " " + p[1]).join("L");
    g +=
      `<g class="rul" pointer-events="none"><path d="${L}" fill="none" stroke="#0b0a09" stroke-opacity=".75" stroke-width="${6 * k}" stroke-linejoin="round" stroke-linecap="round"/><path d="${L}" fill="none" stroke="#fff" stroke-width="${2.6 * k}" stroke-dasharray="${9 * k} ${5 * k}"/>` +
      mRul
        .map(
          (p, i) =>
            `<circle cx="${p[0]}" cy="${p[1]}" r="${8 * k}" fill="${i === mRul.length - 1 ? "#ffb347" : "#fff"}" stroke="#0b0a09" stroke-width="${2.4 * k}"/>`,
        )
        .join("") +
      mRul
        .map((p, i) => {
          if (!i || ruSeg(i) / M_PER / k < 34) return "";
          const a = mRul[i - 1],
            m = { x: (p[0] + a[0]) / 2, y: (p[1] + a[1]) / 2 },
            t = ruTx(ruSeg(i)),
            w = (t.length * 7.4 + 12) * k;
          return `<g ${upr(m)}><rect x="${m.x - w / 2}" y="${m.y - 11 * k}" width="${w}" height="${22 * k}" rx="${11 * k}" fill="#0b0a09e6" stroke="#fff" stroke-width="${k}"/>${T(m.x, m.y + 5 * k, t, "#fff", 14)}</g>`;
        })
        .join("") +
      "</g>";
  }
  $("mDyn").innerHTML = g;
  document.querySelectorAll("#layers [data-l]").forEach(b => {
    const l = b.dataset.l;
    b.hidden = !(
      l === "marks" ||
      (l === "quest"
        ? Object.keys(MAP.qpts).length
        : MAP[{ base: "bases", trade: "traders", shelter: "shelters", zone: "zones" }[l]].some(o => o.x))
    );
  });
  drawCur();
  if (!mDrag) {
    drawSheet();
    const it = mItem(),
      sh = $("msheet");
    const vp = it && toView(it.o.x, it.o.y);
    sh.classList.toggle("atop", (!!it && (vp[1] - mv.y) / mv.h > 0.46) || (document.activeElement === $("mkName") && !!it));
    sh.classList.toggle("rt", !!it && (vp[0] - mv.x) / k < 330);
  }
}
const dist = (x, y) => {
  const q = mePos();
  return q ? Math.round((Math.hypot(x - q[0], y - q[1]) * M_PER) / 10) * 10 : null;
};
const distTx = (x, y) => {
  const d = dist(x, y);
  return d === null ? "" : " · ≈ " + d + " м";
};
function drawSheet() {
  const sh = $("msheet");
  if (String(mSel).startsWith("q:") && mSel !== "q:" + trackedQuest()) mSel = null; // завдання вже не відстежується
  if (!mSel) {
    sh.hidden = true;
    return;
  }
  if (mSel === "comp") return compSheet();
  const [t, id] = mSel.split(":");
  let n = "",
    d = "",
    x,
    y;
  if (t === "b") {
    const b = MAP.bases[+id];
    n = b.n;
    x = b.x;
    y = b.y;
    d = canBase(b.f) ? "Ти можеш тут відродитися" : "Тут ти не відродишся";
  }
  if (t === "t") {
    const r = MAP.traders[+id];
    n = r.n;
    x = r.x;
    y = r.y;
    d = "Торгівля, обмін, ремонт, здача завдань";
  }
  if (t === "s") {
    const h = MAP.shelters[+id];
    n = h.n;
    x = h.x;
    y = h.y;
    d = "Тут можна пересидіти викид";
  }
  if (t === "nofix") return;
  if (t === "z") {
    const z = MAP.zones.find(z => z.n === id);
    n = z.n;
    x = z.x;
    y = z.y;
    d = "Позначено приблизно — точні межі невідомі";
  }
  if (t === "q" && isOrd(id)) {
    const o = S.orders[id];
    n = "Завдання від лідера";
    x = o.x;
    y = o.y;
    d = esc(o.t);
  } else if (t === "q") {
    const q = QUESTS[id],
      st = S.quests[id],
      p = MAP.qpts[id][Math.min(st.step, MAP.qpts[id].length - 1)];
    n = q.n;
    x = p[0];
    y = p[1];
    d = "Зараз: " + q.steps[Math.min(st.step, q.steps.length - 1)];
  }
  if (t === "k" || t === "K" || t === "B") {
    const it = mItem();
    if (!it) {
      sh.hidden = true;
      mSel = null;
      return;
    }
    const m = it.o,
      cl = cellOf(m.x, m.y),
      at = (cl ? "Квадрат " + cl : "Поза сіткою") + distTx(m.x, m.y);
    if (t === "K" && !mEd) {
      sh.innerHTML = `<b>${esc(m.n || (MK[m.t] || MK.point)[0])}</b><span>${m.n ? (MK[m.t] || MK.point)[0] + " · " : ""}${at}</span>`;
      sh.hidden = false;
      return;
    }
    if (m.ord) {
      sh.innerHTML = `<b>Завдання${m.t === "point" ? "" : " · " + (MK[m.t] || MK.point)[0]}</b><span>${esc(m.txt || m.n)}<br>${at}${m.by ? " · від " + esc(m.by) : ""}${m.at ? ", " + esc(m.at) : ""}</span><div class="mkf"><button class="mkd" data-mdel="1">Видалити</button><button class="btn am" data-mok="1">Готово</button></div>`;
      sh.hidden = false;
      return;
    }
    const M = q => Math.round(q * M_PER);
    sh.innerHTML =
      `<b>${t === "B" ? "Будинок" : (MK[m.t] || MK.point)[0]}</b><span>${at}${m.by ? ` · від ${esc(m.by)}, ${esc(m.at || "")}` : ""}${t === "B" ? ` · ${M(m.w)} × ${M(m.h)} м` : ""}</span>` +
      (t === "B"
        ? ""
        : `<div class="mkr">${Object.keys(MK)
            .map(
              k2 =>
                `<button data-mt="${k2}" aria-label="${MK[k2][0]}" class="${m.t === k2 ? "on" : ""}"><svg viewBox="-16 -16 32 32">${mkIcon({ x: 0, y: 0, t: k2 }, 1)}</svg></button>`,
            )
            .join("")}</div>`) +
      `<input class="f" id="mkName" maxlength="24" placeholder="Назва (необов'язково)" value="${esc(m.n || "")}">` +
      (t === "B"
        ? `<div class="mkf"><button class="btn" data-mcp="1">Копія</button><button class="btn" data-mrt="1">Повернути 90°</button></div>`
        : "") +
      `<div class="mkf"><button class="mkd" data-mdel="1">Видалити</button><button class="btn am" data-mok="1">Готово</button></div>`;
    sh.hidden = false;
    return;
  }
  if (t === "me") {
    sh.innerHTML = `<b>Ти тут</b><span>На грі — за GPS телефона</span>`;
    sh.hidden = false;
    return;
  }
  sh.innerHTML = `<b>${n}</b><span>${d}${distTx(x, y)}</span>`;
  sh.hidden = false;
}
// Дотик — курсор стає туди. Тягнеш курсор — рухається він, тягнеш мапу — рухається мапа. Два пальці або + − — масштаб. Дотик до мітки — змінити чи видалити.
// Редактор організатора: вибраний будинок тягнеться пальцем, квадратик змінює розмір, кружечок повертає.
{
  const svg = $("mapSvg"),
    pts = new Map();
  let dg = null,
    pin = null,
    hold = 0,
    mTapT = 0;
  const at = (cx, cy) => {
    const r = svg.getBoundingClientRect(),
      k = mv.w / r.width;
    const [x0, y0] = mCtr(),
      [u, v] = rotV((cx - r.left - r.width / 2) * k, (cy - r.top - r.height / 2) * k, -mr);
    return [x0 + u, y0 + v, k];
  };
  const put = (x, y) => {
    mCur = [Math.max(0, Math.min(1000, x)), Math.max(0, Math.min(1500, y))];
    drawCur();
  };
  const near = (L, x, y, k) =>
    (L || [])
      .map(m => [Math.hypot(m.x - x, m.y + 5 * k - y) / k, m])
      .filter(q => q[0] < 28)
      .sort((a, b) => a[0] - b[0])
      .map(q => q[1])[0];
  const loc = (o, x, y) => {
    const a = (o.r * Math.PI) / 180,
      dx = x - o.x,
      dy = y - o.y;
    return [dx * Math.cos(a) + dy * Math.sin(a), dy * Math.cos(a) - dx * Math.sin(a)];
  };
  const inB = (o, x, y, p) => {
    const [u, v] = loc(o, x, y);
    return Math.abs(u) < o.w / 2 + p && Math.abs(v) < o.h / 2 + p;
  };
  const hit = (x, y, k) => {
    if (mPick || mRul) return null;
    const MC = mapCur();
    let m;
    if (mEd) {
      if ((m = near(MC.k, x, y, k))) return "K:" + m.id;
      m = MC.b.filter(o => inB(o, x, y, 0)).pop() || MC.b.filter(o => inB(o, x, y, 9 * k)).pop();
      return m ? "B:" + m.id : null;
    }
    if (!layers.marks) return null;
    if ((m = near(S.marks, x, y, k))) return "k:" + m.id;
    m = near(MC.k, x, y, k);
    return m ? "K:" + m.id : null;
  };
  // що саме хапає палець у вибраному об'єкті редактора
  const grab = (x, y, k) => {
    if (!mEd) return null;
    const it = mItem();
    if (!it) return null;
    const o = it.o;
    if (it.t === "K") return Math.hypot(o.x - x, o.y - y) < 28 * k ? { o, h: "mv" } : null;
    const [u, v] = loc(o, x, y);
    if (Math.hypot(u, v + o.h / 2 + 30 * k) < 20 * k) return { o, h: "rot" };
    if (Math.hypot(u - o.w / 2 - 13 * k, v - o.h / 2 - 13 * k) < 18 * k) return { o, h: "size" };
    return inB(o, x, y, 10 * k) ? { o, h: "mv" } : null;
  };
  const zoomTo = (w, cx, cy, sx, sy) => {
    mv.w = w;
    setVB();
    const k = mv.w / mv.el,
      [u, v] = rotV((sx - mv.el / 2) * k, (sy - mv.eh / 2) * k, -mr);
    mv.x = cx - u - mv.w / 2;
    mv.y = cy - v - mv.h / 2;
    drawMap(true);
  };
  mapGo = (x, y) => {
    mCur = null;
    const m = (S.marks || []).find(q => q.ord && Math.abs(q.x - x) < 1 && Math.abs(q.y - y) < 1);
    mSel = m ? "k:" + m.id : null;
    layers.marks = 1;
    document.querySelector('#layers [data-l="marks"]').classList.add("on");
    tab("map");
    zoomTo(Math.min(mv.w || 1000, 520), x, y, mv.el / 2, mv.eh / 2);
    if (!m) {
      mCur = [x, y];
      drawMap(true);
    }
  };
  const pinch = () => {
    const [a, b] = [...pts.values()],
      r = svg.getBoundingClientRect();
    return {
      d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1,
      a: (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI,
      mx: (a[0] + b[0]) / 2,
      my: (a[1] + b[1]) / 2,
      x: (a[0] + b[0]) / 2 - r.left,
      y: (a[1] + b[1]) / 2 - r.top,
    };
  };
  svg.addEventListener("contextmenu", e => e.preventDefault());
  svg.addEventListener("touchend", e => e.cancelable && e.preventDefault(), { passive: false });
  // щипок працює, навіть коли один палець потрапив на компас, кнопку чи віконце
  {
    const wrap = document.querySelector(".mapwrap"),
      ov = new Map();
    wrap.addEventListener(
      "pointerdown",
      e => {
        if (e.pointerType !== "touch") return;
        const own = svg.contains(e.target);
        if (!own) ov.set(e.pointerId, [e.clientX, e.clientY]);
        if (!ov.size || ov.size + pts.size + (own ? 1 : 0) !== 2) return;
        e.stopPropagation();
        clearTimeout(hold);
        mTapT = mapHold = Date.now();
        if (own) pts.set(e.pointerId, [e.clientX, e.clientY]);
        for (const [id, p] of ov) pts.set(id, p);
        ov.clear();
        for (const id of pts.keys())
          try {
            svg.setPointerCapture(id);
          } catch {}
        mSel = dg = null;
        drawMap(true);
        const p = pinch(),
          q = at(p.mx, p.my);
        pin = { d: p.d, w: mv.w, cx: q[0], cy: q[1], a: p.a, r: mr, on: false };
      },
      true,
    );
    ["pointerup", "pointercancel"].forEach(t => addEventListener(t, e => ov.delete(e.pointerId), true));
  }
  ["click", "mousedown", "pointerdown"].forEach(t =>
    $("msheet").addEventListener(
      t,
      e => {
        if (Date.now() - mTapT > 250) return;
        e.stopPropagation();
        e.preventDefault();
      },
      true,
    ),
  );
  svg.addEventListener("pointerdown", e => {
    if (document.activeElement && document.activeElement.id === "mkName") document.activeElement.blur();
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    try {
      svg.setPointerCapture(e.pointerId);
    } catch {}
    if (pts.size === 2) {
      const p = pinch(),
        q = at(p.mx, p.my);
      pin = { d: p.d, w: mv.w, cx: q[0], cy: q[1], a: p.a, r: mr, on: false };
      dg = null;
      return;
    }
    if (pts.size > 2) return;
    const [x, y, k] = at(e.clientX, e.clientY),
      rp = mRul ? mRul.findIndex(q => Math.hypot(x - q[0], y - q[1]) < 24 * k) : -1,
      onC = !mRul && mCur && Math.hypot(x - mCur[0], y - mCur[1]) < 30 * k,
      gr = onC ? null : grab(x, y, k);
    dg = {
      sx: e.clientX,
      sy: e.clientY,
      vx: mv.x,
      vy: mv.y,
      k,
      x,
      y,
      cur: onC ? [...mCur] : null,
      rp,
      r0: rp >= 0 && [...mRul[rp]],
      gr,
      o0: gr && { ...gr.o },
      mv: false,
      sheet: !!mSel,
    };
    clearTimeout(hold);
    if (!mEd && !mPick && !mRul && !hit(x, y, k) && x >= 0 && x <= 1000 && y >= 0 && y <= 1500) {
      const me = dg;
      hold = setTimeout(() => {
        if (dg !== me || me.mv || pin) return;
        dg = null;
        mapHold = Date.now();
        mCur = null;
        layers.marks = 1;
        document.querySelector('#layers [data-l="marks"]').classList.add("on");
        mTapT = Date.now();
        mSel = "k:" + markAdd(x, y, "point").id;
        drawMap(true);
        navigator.vibrate && navigator.vibrate(25);
        mMsg("Мітку поставлено. Вибери, що тут");
      }, 520);
    }
  });
  svg.addEventListener("pointermove", e => {
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pin) {
      if (pts.size === 2) {
        const p = pinch();
        let da = ((((p.a - pin.a) % 360) + 540) % 360) - 180;
        if (!pin.on && Math.abs(da) > 9) {
          pin.on = true;
          pin.a = p.a;
          da = 0;
        }
        if (pin.on) {
          mr = ((((pin.r + da) % 360) + 540) % 360) - 180;
          if (Math.abs(mr) < 5) mr = 0;
        }
        zoomTo((pin.w * pin.d) / p.d, pin.cx, pin.cy, p.x, p.y);
      }
      return;
    }
    if (!dg) return;
    const dx = e.clientX - dg.sx,
      dy = e.clientY - dg.sy;
    if (!dg.mv && Math.hypot(dx, dy) < 8) return;
    dg.mv = true;
    const [mx, my] = rotV(dx * dg.k, dy * dg.k, -mr);
    if (dg.rp >= 0 && mRul && mRul[dg.rp]) {
      mapHold = Date.now();
      mRul[dg.rp] = [Math.max(0, Math.min(1000, dg.r0[0] + mx)), Math.max(0, Math.min(1500, dg.r0[1] + my))];
      return drawMap(true);
    }
    if (dg.cur) {
      mapHold = Date.now();
      return put(dg.cur[0] + mx, dg.cur[1] + my);
    }
    if (dg.gr) {
      mapHold = Date.now();
      mDrag = true;
      const { o, h } = dg.gr,
        q = dg.o0,
        X = mx,
        Y = my,
        a = (q.r * Math.PI) / 180;
      if (h === "mv") {
        o.x = Math.max(0, Math.min(1000, q.x + X));
        o.y = Math.max(0, Math.min(1500, q.y + Y));
      } else if (h === "size") {
        const U = X * Math.cos(a) + Y * Math.sin(a),
          V = Y * Math.cos(a) - X * Math.sin(a);
        o.w = Math.max(5, Math.min(600, q.w + U));
        o.h = Math.max(5, Math.min(600, q.h + V));
        const du = (o.w - q.w) / 2,
          dv = (o.h - q.h) / 2;
        o.x = q.x + du * Math.cos(a) - dv * Math.sin(a);
        o.y = q.y + du * Math.sin(a) + dv * Math.cos(a);
      } else {
        const A = (px, py) => (Math.atan2(py - q.y, px - q.x) * 180) / Math.PI;
        let r = Math.round(q.r + A(dg.x + X, dg.y + Y) - A(dg.x, dg.y));
        r = ((r % 360) + 360) % 360;
        const n = Math.round(r / 90) * 90;
        o.r = Math.abs(r - n) < 4 ? n % 360 : r;
      }
      return drawMap(true);
    }
    mv.x = dg.vx - mx;
    mv.y = dg.vy - my;
    setVB();
  });
  const end = e => {
    clearTimeout(hold);
    mTapT = Date.now();
    pts.delete(e.pointerId);
    const d = dg;
    dg = null;
    if (mDrag) {
      mDrag = false;
      if (d && d.gr) mSave("B");
      drawMap(true);
    }
    if (pin) {
      mapHold = Date.now();
      if (!pts.size) pin = null;
      return;
    }
    if (!d) return;
    if ((d.cur || d.gr || d.rp >= 0) && d.mv) mapHold = Date.now();
    if (d.mv || e.type !== "pointerup") return;
    const [x, y, k] = at(e.clientX, e.clientY);
    if (mRul) {
      if (mRul.length >= 30) return;
      const o = layers.marks && (near(S.marks, x, y, k) || near(mapCur().k, x, y, k));
      mRul.push(o ? [o.x, o.y] : [Math.max(0, Math.min(1000, x)), Math.max(0, Math.min(1500, y))]);
      return drawMap(true);
    }
    if (mPick) return pickTap(x, y, k);
    const h = hit(x, y, k);
    if (h) {
      mCur = null;
      mSel = h === mSel ? null : h;
      return drawMap(true);
    }
    if (d.sheet) {
      mSel = null;
      drawMap(true);
    }
    const o = document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-m]");
    if (o) {
      mSel = o.dataset.m;
      return drawMap(true);
    }
    put(x, y);
  };
  svg.addEventListener("pointerup", end);
  svg.addEventListener("pointercancel", end);
  svg.addEventListener(
    "wheel",
    e => {
      e.preventDefault();
      const [x, y] = at(e.clientX, e.clientY),
        r = svg.getBoundingClientRect();
      zoomTo(mv.w * (e.deltaY > 0 ? 1.18 : 1 / 1.18), x, y, e.clientX - r.left, e.clientY - r.top);
    },
    { passive: false },
  );
  // кнопки + − наближають до курсора, а без нього — до центра екрана
  const zoom = f => {
    let p = mCur && toView(...mCur);
    if (!p || p[0] < mv.x || p[0] > mv.x + mv.w || p[1] < mv.y || p[1] > mv.y + mv.h) p = null;
    const [cx, cy] = p ? mCur : mCtr();
    zoomTo(mv.w * f, cx, cy, mv.el / 2, mv.eh / 2);
  };
  if (window.ResizeObserver)
    new ResizeObserver(() => {
      if (mapOn()) drawMap(true);
    }).observe(svg);
  const sheet = $("msheet");
  const setN = o => {
    const nm = $("mkName");
    if (nm) o.n = nm.value.trim().slice(0, 24);
  };
  sheet.addEventListener("click", e => {
    const it = mItem(),
      b = e.target.closest("[data-mt],[data-mdel],[data-mok],[data-mcp],[data-mrt]");
    if (!it || !b) return;
    const { o, L, t } = it,
      d = b.dataset;
    setN(o);
    if (d.mdel) {
      L.splice(L.indexOf(o), 1);
      mSel = null;
    } else if (d.mok) mSel = null;
    else if (d.mt) o.t = d.mt;
    else if (d.mrt) o.r = (o.r + 90) % 360;
    else if (d.mcp) {
      const c = { ...o, id: mId(), n: "", y: Math.min(1480, o.y + Math.max(o.h, 30) + 14) };
      L.push(c);
      mSel = "B:" + c.id;
    }
    mSave(t);
    drawMap(true);
  });
  sheet.addEventListener("change", e => {
    const it = e.target.id === "mkName" && mItem();
    if (it) {
      setN(it.o);
      mSave(it.t);
      mapKey = "·";
    }
  });
  // чотири мітки одразу; в редакторі ще й «Будинок»
  $("mkBar").innerHTML =
    Object.keys(MK)
      .map(
        (t, i) =>
          `<button type="button" ${i > 3 ? 'class="x2" ' : ""}data-mk="${t}"><svg viewBox="-16 -16 32 32">${mkIcon({ x: 0, y: 0, t }, 1)}</svg>${MK[t][0]}</button>`,
      )
      .join("") +
    `<button type="button" data-mk="house" id="mkHouse" hidden><svg viewBox="-16 -16 32 32"><rect x="-14" y="-7" width="28" height="14" fill="#4a4741" stroke="#e6dcc6" stroke-width="2"/><path d="M-14 0H14" stroke="#1b1a18" stroke-width="1.6"/></svg>Будинок</button><button type="button" id="mkMo" aria-expanded="false"><svg viewBox="-16 -16 32 32"><path d="M-7-3L0 4 7-3" fill="none" stroke="currentColor" stroke-width="2.600"/></svg><span>Ще</span></button>`;
  $("mkMo").onclick = () => {
    const on = $("mkBar").classList.toggle("all");
    $("mkMo").setAttribute("aria-expanded", on);
    $("mkMo").lastElementChild.textContent = on ? "Згорнути" : "Ще";
  };
  const place = (t, x, y) => {
    mSel = mCur = null;
    if (mEd) {
      const D = mDraft(),
        id = mId();
      if (t === "house") {
        const l = D.b[D.b.length - 1];
        D.b.push({ id, x, y, w: l ? l.w : 74, h: l ? l.h : 22, r: l ? l.r : 0, n: "" });
        mSel = "B:" + id;
      } else D.k.push({ id, t, x, y, n: "" });
      mSave("K");
      return drawMap(true);
    }
    layers.marks = 1;
    document.querySelector('#layers [data-l="marks"]').classList.add("on");
    markAdd(x, y, t);
    mMsg("Мітку поставлено. Торкнись її, щоб змінити");
  };
  // значок можна натиснути (стане на місце курсора) або витягнути пальцем просто на мапу; під час тягнення він вище пальця, щоб його було видно
  let mdEnd = 0;
  const bar = $("mkBar"),
    gh = $("mGhost"),
    LIFT = 44;
  const over = (x, y) => {
    const r = svg.getBoundingClientRect();
    if (x < r.left || x > r.right || y < r.top || y > r.bottom) return null;
    const [a, b] = at(x, y);
    return a >= 0 && a <= 1000 && b >= 0 && b <= 1500 ? [a, b] : null;
  };
  bar.addEventListener("pointerdown", e => {
    const b = e.target.closest("[data-mk]");
    if (!b || md) return;
    md = { id: e.pointerId, t: b.dataset.mk, b, x: e.clientX, y: e.clientY, on: false };
    try {
      bar.setPointerCapture(e.pointerId);
    } catch {}
  });
  bar.addEventListener("pointermove", e => {
    if (!md || e.pointerId !== md.id) return;
    if (!md.on) {
      if (Math.hypot(e.clientX - md.x, e.clientY - md.y) < 10) return;
      md.on = true;
      mSel = mCur = null;
      drawMap(true);
      gh.innerHTML = md.b.querySelector("svg").outerHTML;
      gh.hidden = false;
    }
    const y = e.clientY - LIFT,
      p = over(e.clientX, y);
    gh.style.transform = `translate(${e.clientX}px,${y}px)`;
    gh.classList.toggle("no", !p);
    mMsg(p ? "Квадрат " + (cellOf(...p) || "—") : "Відпусти над мапою");
  });
  const mdUp = e => {
    if (!md || e.pointerId !== md.id) return;
    const d = md;
    md = null;
    gh.hidden = true;
    if (!d.on) {
      if (e.type === "pointerup") {
        mdEnd = Date.now();
        tapMk(d.t);
      }
      return;
    }
    mdEnd = Date.now();
    const p = e.type === "pointerup" && over(e.clientX, e.clientY - LIFT);
    if (p) place(d.t, ...p);
    else drawMap(true);
  };
  bar.addEventListener("pointerup", mdUp);
  bar.addEventListener("pointercancel", mdUp);
  const tapMk = t => {
    if (!mCur) {
      mSel = null;
      drawMap(true);
      return mMsg("Перетягни значок на мапу або спершу торкнись місця");
    }
    place(t, ...mCur);
  };
  bar.onclick = e => {
    const b = e.target.closest("[data-mk]");
    if (b && Date.now() - mdEnd > 500) tapMk(b.dataset.mk);
  }; // клавіатура й програмний клік
  // лінійка: починається від вибраної мітки або курсора, далі кожен дотик додає точку, а точку можна тягнути
  $("mzRu").onclick = () => {
    if (mRul) mRul = null;
    else {
      const it = mItem();
      mRul = it ? [[it.o.x, it.o.y]] : mCur ? [[...mCur]] : [];
    }
    mSel = mCur = null;
    mNoteT = 0;
    drawMap(true);
  };
  $("ruBk").onclick = () => {
    mRul && mRul.pop();
    drawMap(true);
  };
  $("ruCl").onclick = () => {
    if (mRul) mRul = [];
    drawMap(true);
  };
  $("ruOk").onclick = () => {
    mRul = null;
    drawMap(true);
  };
  $("mzEd").onclick = () => {
    if (!isOrg()) return;
    mDraft();
    mEd = true;
    mSel = mCur = null;
    drawMap(true);
  };
  $("medOk").onclick = () => {
    mEd = false;
    mSel = mCur = null;
    drawMap(true);
    if (S.mapD && S.mapD.dirty) mMsg("Чернетку збережено. Гравці побачать зміни після публікації");
  };
  $("medPub").onclick = () => {
    mSel = null;
    drawMap(true);
    mapPub();
  };
  $("medQr").onclick = async () => {
    const raw = await mapRaw(Date.now());
    if (!window.qrcode || raw.length > 1500) return mMsg("Мапа завелика для QR. Опублікуй її через інтернет");
    const q = qrcode(0, "L");
    q.addData(raw);
    q.make();
    $("mqQr").innerHTML = q.createImgTag(4, 0);
    $("mqBox").hidden = false;
  };
  $("mqOk").onclick = () => {
    $("mqBox").hidden = true;
  };
  $("mzN").onclick = () => {
    const [x, y] = mCtr();
    mr = 0;
    zoomTo(mv.w, x, y, mv.el / 2, mv.eh / 2);
  };
  $("mzIn").onclick = () => zoom(0.7);
  $("mzOut").onclick = () => zoom(1 / 0.7);
  $("mzMe").onclick = () => {
    const q = mePos();
    if (!q) {
      mSel = "nofix";
      $("msheet").innerHTML =
        "<b>Положення невідоме</b><span>" +
        (MAP.geo ? "GPS недоступний або заглушений" : "Мапу ще не прив'язано до GPS") +
        ". Мапа й мітки працюють без нього.</span>";
      $("msheet").hidden = false;
      return;
    }
    const [px, py] = q;
    mSel = "me";
    zoomTo(Math.min(mv.w, 500), px, py, mv.el / 2, mv.eh / 2);
  };
  $("layers").onclick = e => {
    const b = e.target.closest("[data-l]");
    if (!b) return;
    layers[b.dataset.l] ^= 1;
    b.classList.toggle("on", !!layers[b.dataset.l]);
    drawMap(true);
  };
}

// ===== src/js/screens/keyboard.js
// ---------- клавіатура телефона: поле, у яке пишуть, завжди видно над нею ----------
if (window.visualViewport) {
  let pad = null;
  const vv = visualViewport,
    fix = () => {
      const kb = innerHeight - vv.height,
        el = document.activeElement,
        box = el && /^(INPUT|TEXTAREA)$/.test(el.tagName) && el.closest(".view,.sale");
      if (pad && (pad !== box || kb < 120)) {
        pad.style.paddingBottom = "";
        pad = null;
      }
      if (kb < 120 || !box || box.id === "v-map") return;
      pad = box;
      box.style.paddingBottom = kb + "px";
      const r = el.getBoundingClientRect();
      if (r.bottom > vv.height - 12 || r.top < 60) el.scrollIntoView({ block: "center" });
    };
  vv.addEventListener("resize", fix);
  document.addEventListener("focusin", () => setTimeout(fix, 60));
  document.addEventListener("focusout", () => setTimeout(fix, 60));
}
document.addEventListener("focusin", e => {
  if (e.target.id === "mkName") $("msheet").classList.add("atop");
});

// ===== src/js/screens/compass.js
// ---------- компас: північ на диску завжди дивиться на справжню північ, трикутник угорі — куди спрямовано телефон ----------
const DECL = 8; // магнітне схилення в Україні: магнітна північ на стільки градусів східніше справжньої
let compH = 0,
  compT = 0,
  compRaw = 0,
  compAt = 0,
  compRaf = 0,
  compWas = 0;
{
  let t = "";
  for (let i = 0; i < 36; i++) t += `<path d="M0-41V${i % 9 ? (i % 3 ? -38 : -36) : -33}" transform="rotate(${i * 10})"/>`;
  const ray = (a, r, w) =>
    `<g transform="rotate(${a})"><path d="M0 ${-r}L${w} ${-w}L0 0Z" fill="#8f8672"/><path d="M0 ${-r}L${-w} ${-w}L0 0Z" fill="#d9cdb4"/></g>`;
  $("mComp").innerHTML =
    `<svg viewBox="-50 -50 100 100"><circle r="46" fill="#100e0cd9" stroke="#8f8672" stroke-width="1.6"/><g id="mDial"><g stroke="#8f8672" stroke-width="1">${t}</g>${[45, 135, 225, 315].map(a => ray(a, 15, 3.4)).join("")}${[90, 180, 270].map(a => ray(a, 22, 4)).join("")}<path d="M0-22L4-4L0 0L-4-4Z" fill="#e0412f"/><circle r="2.4" fill="#16130f" stroke="#d9cdb4"/>${[
      ["Пн", 0, -26],
      ["Сх", 27, 0],
      ["Пд", 0, 27],
      ["Зх", -27, 0],
    ]
      .map(
        ([n, x, y], i) =>
          `<text data-cx="${x}" data-cy="${y}" x="${x}" y="${y + 3.6}" text-anchor="middle" font-family="Oswald,sans-serif" font-weight="600" font-size="10.5" fill="${i ? "#e6dcc6" : "#ff6a55"}">${n}</text>`,
      )
      .join("")}</g><path d="M0-49L5-40H-5Z" fill="#ef8f22" stroke="#16130f"/></svg>`;
}
function compDraw() {
  compRaf = 0;
  let d = ((((compT - compH) % 360) + 540) % 360) - 180;
  compH = Math.abs(d) < 0.4 ? compT : compH + d * 0.2;
  $("mDial").setAttribute("transform", `rotate(${(-compH).toFixed(1)})`);
  $("mDial")
    .querySelectorAll("text")
    .forEach(t => t.setAttribute("transform", `rotate(${compH.toFixed(1)} ${t.dataset.cx} ${t.dataset.cy})`));
  if (compH !== compT && mapOn()) compRaf = requestAnimationFrame(compDraw);
}
// Курс — куди дивиться верх екрана. Коли телефон тримають майже вертикально, береться напрям погляду крізь екран: інакше стрілка стрибає.
function compEv(e) {
  let h = null;
  const R = Math.PI / 180,
    th = ((screen.orientation && screen.orientation.angle) || 0) * R;
  if (typeof e.webkitCompassHeading === "number") h = e.webkitCompassHeading + th / R;
  else if (e.alpha !== null && (e.absolute || e.type === "deviceorientationabsolute")) {
    const a = e.alpha * R,
      b = (e.beta || 0) * R,
      g = (e.gamma || 0) * R,
      sa = Math.sin(a),
      ca = Math.cos(a),
      sb = Math.sin(b),
      cb = Math.cos(b),
      sg = Math.sin(g),
      cg = Math.cos(g),
      S1 = Math.sin(th),
      C1 = Math.cos(th);
    const X = [cg * ca - sg * sb * sa, cg * sa + sg * sb * ca, -sg * cb],
      Y = [-sa * cb, ca * cb, sb],
      Z = [-sg * ca - cg * sb * sa, -sg * sa + cg * sb * ca],
      U = X.map((v, i) => v * S1 + Y[i] * C1),
      t = Math.max(0, Math.min(1, (Math.abs(U[2]) - 0.7) / 0.25)),
      q = Math.sign(U[2]) * t;
    const E = U[0] * (1 - t) + Z[0] * q,
      N = U[1] * (1 - t) + Z[1] * q;
    if (Math.hypot(E, N) > 0.1) h = Math.atan2(E, N) / R;
  }
  if (h === null || !isFinite(h)) return;
  compAt = Date.now();
  compRaw = h + DECL;
  compSet();
}
function compSet() {
  compT = (((compRaw + (S.compOff || 0)) % 360) + 360) % 360;
  if (!compRaf) compRaf = requestAnimationFrame(compDraw);
  const v = $("cmpV");
  if (v) v.textContent = compTx();
  if (v && mSel === "comp" && !compWas) {
    compWas = 1;
    compSheet();
  }
}
const compTx = () =>
  Date.now() - compAt > 3000
    ? "немає даних"
    : (Math.round(compT) % 360) +
      "° · " +
      ["північ", "північний схід", "схід", "південний схід", "південь", "південний захід", "захід", "північний захід"][
        Math.round(compT / 45) % 8
      ];
function compSheet() {
  const sh = $("msheet");
  sh.innerHTML = `<b>Компас</b><span>Верх телефона дивиться: <em id="cmpV" style="color:var(--fg);font-style:normal">${compTx()}</em>${Date.now() - compAt > 3000 ? "<br>Телефон не дає даних компаса. У додатку Claude вони закриті: відкрий це посилання в Chrome і дозволь рух." : "<br>Показує неправильно? Поводи телефоном вісімкою подалі від металу. Якщо не допомогло, направ верх телефона точно на північ і натисни кнопку."}</span><div class="mkf"><button class="btn am" type="button" data-cn="1">Тут північ</button><button class="btn" type="button" data-cr="1"${S.compOff ? "" : " disabled"}>Скинути</button></div>`;
  sh.hidden = false;
}
$("msheet").addEventListener("click", e => {
  const b = e.target.closest("[data-cn],[data-cr]");
  if (!b) return;
  if (b.dataset.cn) {
    if (Date.now() - compAt > 3000) return;
    S.compOff = Math.round((((-compRaw % 360) + 540) % 360) - 180);
  } else S.compOff = 0;
  save();
  compSet();
  compSheet();
});
const compOn = () => ["deviceorientationabsolute", "deviceorientation"].forEach(t => addEventListener(t, compEv)),
  compOff = () => ["deviceorientationabsolute", "deviceorientation"].forEach(t => removeEventListener(t, compEv));
$("mComp").onclick = async () => {
  motOn();
  mSel = mSel === "comp" ? null : "comp";
  drawMap(true);
};

// анабіотик із запасу
document.addEventListener("click", e => {
  if (e.target.id !== "anaBtn" || !emiPhase() || !S.anabioN || S.dead) return;
  S.anabioN--;
  S.anabio = S.emiStart;
  log("Вколото анабіотик");
  findTone();
  save();
  draw();
});

// ===== src/js/screens/trader.js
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

// ===== src/js/link/table.js
// ---------- синхронізація з Google-таблицею ----------
async function hmac16(key, msg) {
  const enc = new TextEncoder();
  const k = await crypto.subtle.importKey("raw", enc.encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const b = new Uint8Array(await crypto.subtle.sign("HMAC", k, enc.encode(msg)));
  return [...b]
    .map(x => x.toString(16).padStart(2, "0"))
    .join("")
    .slice(0, 16);
}
function playerRec() {
  const d = sumData();
  return {
    type: "player",
    id: `player:${GAME}:${MY_ID}`,
    game: GAME,
    pid: MY_ID,
    ts: Date.now(),
    d: {
      cs: S.prof.cs || "",
      fac: S.faction,
      spec: S.prof.spec || "",
      alive: d.alive,
      deaths: d.deaths,
      reanim: d.reanim,
      earned: d.earned,
      emi: S.st.emiSurv || 0,
      emiD: S.st.emiDeaths || 0,
      bal: S.bal,
      ach: d.ach,
      quests: d.quests,
      notes: d.notes,
      suit: S.suit ? `${SUITS[S.suit.k].n} ${Math.floor(S.suit.dur)} %` : "",
    },
  };
}

// ===== src/js/screens/swipe.js
// ---------- свайпи між екранами ----------
// вліво — наступний екран, вправо — попередній; у підекранах і деталях свайп вправо = «Назад»
{
  let sx = 0,
    sy = 0,
    st = 0,
    on = false,
    mapDir = 0;
  const navs = TABS; // разом із «Гра» та «Торг», якщо вони є
  const NOSWIPE =
    "#mapSvg, .awv, .mapwrap, .mapbar, #dkhit, .layers, input, textarea, select, .dead, .sale, .kask, .goods, .backbar, .skin #v-state:not(.tac) #char, #ntB, .shee";
  const scr = $("scr");
  const goBack = () => {
    if (cur === "journal" && jOpen) {
      jOpen = false;
      drawJ();
      return true;
    }
    if (cur === "notes" && nOpen) {
      nOpen = false;
      drawN();
      return true;
    }
    if (cur === "profedit") {
      tab(document.querySelector("#v-profedit .backbar [data-go]").dataset.go, -1);
      return true;
    }
    if (PARENT[cur]) {
      tab(PARENT[cur], -1);
      return true;
    }
    return false;
  };
  scr.addEventListener(
    "touchstart",
    e => {
      const t = e.touches[0],
        r = scr.getBoundingClientRect();
      // мапа: видно всю ширину — гортається свайпом; наближена — палець рухає мапу, а гортає лише тоді, коли вона вже вперлась у край
      mapDir = 0;
      if (cur === "map" && !mEd && !mPick && !mRul && !e.target.closest(".msheet, #mkBar")) {
        const pd = mv.w < 990 ? mv.w * 0.12 : 0,
          all = (mv.w >= 990 && !mr) || !!e.target.closest(".mapbar");
        mapDir = all ? 3 : mr ? 0 : (mv.x <= 1 - pd ? 1 : 0) + (mv.x + mv.w >= 999 + pd ? 2 : 0);
      }
      const edge = mapDir > 0;
      const inTr = cur === "trade" && !!e.target.closest("#v-trade") && e.target !== document.activeElement; // у торговця гортати можна з будь-якого місця, навіть із плиток товарів
      on = e.touches.length === 1 && (edge || inTr || !e.target.closest(NOSWIPE)) && t.clientX - r.left > 18 && r.right - t.clientX > 18;
      sx = t.clientX;
      sy = t.clientY;
      st = Date.now();
    },
    { passive: true },
  );
  scr.addEventListener(
    "touchend",
    e => {
      if (!on) return;
      on = false;
      if (Date.now() - mapHold < 400) return;
      const t = e.changedTouches[0],
        dx = t.clientX - sx,
        dy = t.clientY - sy;
      if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.6 || Date.now() - st > 700 || S.dead) return;
      if (cur === "trade") {
        const q = TRT.indexOf(trCur) + (dx < 0 ? 1 : -1);
        if (q >= 0 && q < TRT.length) {
          document.activeElement?.blur?.();
          return trTab(TRT[q], dx < 0 ? 1 : -1);
        }
      }
      if (cur === "state" && dx > 0) {
        hideHint();
        return tab("card", -1);
      } // особова справа — ліворуч від Профілю
      if (cur === "card") return dx < 0 ? tab("state", 1) : undefined;
      if (cur === "ach") {
        const q = ACT.indexOf(acPg) + (dx < 0 ? 1 : -1);
        if (ACT[q]) return acTab(ACT[q], dx < 0 ? 1 : -1);
      }
      if (cur === "map" && !(mapDir & (dx > 0 ? 1 : 2))) return;
      if (dx > 0 && goBack()) return;
      const N = navs(),
        top = PARENT[cur] || cur,
        i = N.indexOf(top);
      if (i < 0) return;
      const j = i + (dx < 0 ? 1 : -1);
      if (j < 0 || j >= N.length) return;
      if (N[j] === "trade" && dx < 0) trTab("sell");
      tab(N[j], dx < 0 ? 1 : -1);
      hideHint();
    },
    { passive: true },
  );
}
// одноразова підказка: лише тому, хто вже зареєструвався (на реєстрації гортання немає)
let hintEl = null,
  hintDone = !matchMedia("(pointer:coarse)").matches;
function hideHint() {
  const el = hintEl;
  if (!el) return;
  hintEl = null;
  el.style.opacity = 0;
  setTimeout(() => el.remove(), 450);
  try {
    localStorage.setItem("kpk-swipe-hint", "1");
  } catch {}
}
function showHint() {
  if (hintDone) return;
  hintDone = true;
  try {
    if (localStorage.getItem("kpk-swipe-hint")) return;
  } catch {}
  hintEl = document.createElement("div");
  hintEl.className = "swipehint";
  hintEl.textContent = "← Гортай вбік, щоб перемикати екрани →";
  $("scr").appendChild(hintEl);
  setTimeout(hideHint, 6000);
}

// ===== src/js/screens/rating.js
// ---------- рейтинг ----------
// Топ-20 завантажується лише кнопкою «Оновити»; показники гравця йдуть самі (link/table-sync.js).
// Ключ гри — той самий, що GAME_KEY у властивостях скрипта таблиці.
const PTS = { hour: 50, quest: 100, emission: 75, ach: 100, note: 20, death: -25, emiDeath: -25 };
{
  const f = n => (n > 0 ? "+" : "−") + Math.abs(n); // підказка береться з тих самих чисел, що й підрахунок
  $("ptsHint").textContent =
    `Очки: кожна повна година живим ${f(PTS.hour)} · виконане завдання ${f(PTS.quest)} · пережитий викид ${f(PTS.emission)} · досягнення ${f(PTS.ach)} · знайдений запис ${f(PTS.note)} · смерть ${f(PTS.death)} · смерть під викидом ${f(PTS.death + PTS.emiDeath)}.`;
}
const myPts = () => {
  const d = sumData(),
    h = Math.floor(d.alive / 3600),
    e = S.st.emiSurv || 0,
    ed = S.st.emiDeaths || 0;
  return {
    total:
      h * PTS.hour +
      d.quests * PTS.quest +
      e * PTS.emission +
      d.ach * PTS.ach +
      d.notes * PTS.note +
      d.deaths * PTS.death +
      ed * PTS.emiDeath,
  };
};
// запит до таблиці: 20 с без відповіді — помилка, а не вічне чекання (інакше кнопка «Оновити» мовчить до перезапуску)
const tblAsk = async (u, o) => (await fetch(u, { ...o, signal: AbortSignal.timeout(20000) })).json();
const inShow = /claude/.test(location.hostname + document.referrer); // показова версія на claude.ai: зв'язок з таблицею там закрито
const isNet = () => navigator.onLine;
const LB_GAP = 20000; // після вдалого оновлення кнопка відпочиває, щоб зайвий раз не питати таблицю
let lbBusy = false,
  lbAt = 0;
async function lbSync() {
  const say = t => ($("rateNote").textContent = t);
  if (!isNet()) return say("Немає інтернету. Натисни «Оновити», коли з'явиться зв'язок.");
  if (lbBusy) return; // повторний дотик, поки йде запит, нового не створює
  lbBusy = true;
  say("Оновлюю…");
  const sim = S.sim;
  let bad = "";
  try {
    // у симуляторі рейтинг лише показуємо: вигадані показники в таблицю не йдуть
    if (!sim) {
      bad = await tqSend();
    }
    const res = await tblAsk(`${TABLE_URL}?top=20&game=${encodeURIComponent(GAME)}` + (sim ? "" : `&id=${MY_ID}`));
    if (!res.ok) throw new Error(res.error || "таблиця відмовила");
    if (!sim && !S.sim && Array.isArray(res.cmds) && res.cmds.length) await cmdPull(res.cmds, GAME_KEY, GAME);
    if (S.sim === sim) {
      lbAt = Date.now();
      S.lb = { list: res.list || [], total: res.total || 0, me: res.me || null, at: hhmm() };
      save();
      draw();
    }
    say(
      sim
        ? "Увімкнено симулятор: рейтинг показано, але твої показники не надсилаються."
        : bad
          ? `Рейтинг оновлено, але твої показники не записались: ${bad}.`
          : "Оновлено, твої показники записано.",
    );
  } catch (e) {
    say(
      inShow
        ? "Це показова версія, зв'язку з таблицею тут немає. Рейтинг працює у справжньому КПК: vitojacksonold.github.io/kpk"
        : `Не вдалося зв'язатися з таблицею${bad ? ": " + bad : e && e.name === "Error" ? ": " + e.message : ""}. Перевір інтернет і спробуй ще раз.`,
    );
  } finally {
    lbBusy = false;
  }
}
async function cmdPull(list, key, game) {
  const done = [];
  for (const raw of list.slice(0, 30)) {
    try {
      if (/^MARS\|PAY\|/.test(String(raw))) {
        done.push(raw);
        useCode(String(raw));
        continue;
      }
      {
        const l = ldOpen(raw);
        if (l) {
          done.push(raw);
          ldNet = true;
          try {
            useCode(l);
          } finally {
            ldNet = false;
          }
          continue;
        }
      }
      const c = await cmdOpen(String(raw));
      if (c === null) continue;
      done.push(raw);
      if (c && c.t === "H") {
        const r = useCmd(c);
        if (r.e && !/уже використано/.test(r.e)) log("Команда організатора не виконана: " + r.e);
      }
    } catch {}
  }
  if (done.length && save()) {
    // не збереглося — не підтверджуємо: скрипт віддасть те саме ще раз
    try {
      const sg = await hmac16(key, "ack:" + game + ":" + MY_ID + "|" + JSON.stringify(done));
      await tblAsk(TABLE_URL, { method: "POST", body: JSON.stringify({ ack: { game, pid: MY_ID, raws: done }, sig: sg }) });
    } catch {}
  }
}
function drawRate() {
  const p = myPts(),
    lb = S.lb || { list: [] },
    place = lb.me ? lb.me.place : lb.list.findIndex(x => x.id === MY_ID) + 1;
  txt("myPts", p.total);
  txt("myPlace", place || "—");
  txt("myOf", place && lb.total ? `з ${lb.total}` : lb.list.length ? "ще не в рейтингу" : "");
  txt("rateSub", lb.at ? `Топ-20 · оновлено о ${lb.at}` : "Топ-20 · ще не завантажено");
  txt("mRate", (place ? `Місце ${place}` + (lb.total ? ` з ${lb.total}` : "") + " · " : "") + `очок: ${p.total}`);
  const row = (x, n, me) =>
    `<div class="rk${me ? " me" : ""}${n < 4 ? " tp" : ""}"><b>${n}</b><span>${esc(x.cs || x.id)}<small>${esc(x.fac || "")}</small></span><em>${+x.pts || 0}</em></div>`;
  let list = lb.list
    .slice(0, 20)
    .map((x, i) => row(x, i + 1, x.id === MY_ID))
    .join("");
  // я поза топ-20 — свій рядок окремо під списком
  if (place > 20 && lb.me) list += `<div class="rkd">• • •</div>` + row({ ...lb.me, cs: lb.me.cs || csName() }, place, true);
  put(
    "rateList",
    list ||
      `<div class="note">${inShow ? "Показова версія: зв'язку з таблицею немає. Рейтинг працює у справжньому КПК." : S.sim ? "Увімкнено симулятор. Натисни «Оновити», щоб побачити рейтинг." : "Натисни «Оновити», щоб завантажити рейтинг."}</div>`,
  );
  if (lb.demo) $("rateNote").textContent = "Це приклад. Справжні гравці з'являться, коли КПК працюватиме на твоєму сайті.";
}
$("rateNow").onclick = () => {
  const w = LB_GAP - (Date.now() - lbAt);
  if (w > 0 && !lbBusy) return ($("rateNote").textContent = `Щойно оновлено. Ще раз можна за ${Math.ceil(w / 1000)} с.`);
  lbSync();
};
// коли саме питати таблицю; що питати — link/table-sync.js
addEventListener("online", () => netSync());
setInterval(() => netSync(), 120000);
setInterval(() => S.dead && netSync(), 30000);
setTimeout(() => netSync(), 3000);

// ===== src/js/link/table-sync.js
// ---------- зв'язок із таблицею: що й як часто ----------
// Google дає скрипту обмежену кількість звернень на добу, тому питаємо рідко й пачками.
// • раз на 2 хв — перекази, завдання лідера й команди організатора; гроші з черги йдуть тим самим кроком;
// • раз на 30 хв — показники гравця, досягнення й події, а також розклад викидів і мапа;
// • рейтинг — лише кнопкою «Оновити».
const TQ_PACK = 30;
async function tqSend() {
  const key = GAME_KEY,
    money = r => (r.type === "money" ? 0 : 1),
    recs = [playerRec(), ...[...(S.tq || [])].sort((a, b) => money(a) - money(b)).slice(0, TQ_PACK)]; // гроші першими
  for (const r of recs) r.sig = await hmac16(key, r.id + "|" + JSON.stringify(r.d));
  try {
    const w = await tblAsk(TABLE_URL, { method: "POST", body: JSON.stringify({ records: recs }) });
    S.tqT = Date.now();
    if (!w.ok) return w.error || "таблиця відмовила";
    const ok = w.accepted || [];
    S.tq = (S.tq || []).filter(r => !ok.includes(r.id));
    save();
    return w.bad ? "ключ гри в КПК і в скрипті не збігається" : "";
  } catch {
    return "таблиця не відповіла";
  }
}
const tqDue = () => {
  const q = S.tq || [];
  return Date.now() - (S.tqT || 0) > STAT_MS || q.length >= TQ_PACK || q.some(r => r.type === "money");
};
let nsBusy = false;
async function netSync(all) {
  if (!isNet() || S.sim || nsBusy || lbBusy) return;
  nsBusy = true;
  try {
    if (all || tqDue()) await tqSend();
    const r = await tblAsk(`${TABLE_URL}?top=1&cmd=1&game=${encodeURIComponent(GAME)}&id=${MY_ID}`);
    if (!r.ok || S.sim) return;
    if (Array.isArray(r.cmds) && r.cmds.length) await cmdPull(r.cmds, GAME_KEY, GAME);
    // новий скрипт каже, які версії розкладу й мапи опубліковано: завантажуємо, щойно з'явилась новіша
    if (r.cv > ((S.cfg && S.cfg.v) || 0)) cfgFetch();
    if (r.mv > mapAll().v) mapFetch();
  } catch {
  } finally {
    nsBusy = false;
  }
}

// ===== src/js/screens/leader-tasks.js
// ---------- завдання від лідера фракції ----------
// Приходять кодом ORD (QR або інтернет), лежать у S.orders[ORD-номер] і показуються в «Завданнях» поруч із сюжетними:
// t — текст, by/at — від кого й коли, f — фракція, rw — винагорода, mk — мітки (див. task-form.js), x/y — перша з них, me — особисто мені, nw — нове, done — виконано.
const isOrd = id => String(id).startsWith("ORD-");
const ordMine = id => {
  const o = (S.orders || {})[id];
  return !!o && (!o.f || o.f === S.faction); // пішов із фракції — її завдання зникають зі списку
};
const ordAll = () =>
  Object.keys(S.orders || {})
    .filter(ordMine)
    .reverse();
// усі активні завдання: спершу свіжі від лідера, далі сюжетні
const taskAct = () => [
  ...ordAll().filter(id => !S.orders[id].done),
  ...Object.keys(S.quests).filter(id => QUESTS[id] && !S.quests[id].done),
];
const ordName = (o, n = 60) => esc(o.t.length > n ? o.t.slice(0, n - 1).trimEnd() + "…" : o.t);
const ordCell = o => (o.x === undefined ? "" : cellOf(o.x, o.y) ? "квадрат " + cellOf(o.x, o.y) : "місце на мапі");
const ordInfo = o =>
  [
    (o.me ? "Особисто тобі · " : "Від лідера: ") + esc(o.by),
    ordCell(o) + (o.mk && o.mk.length > 1 ? ` і ще ${mkPl(o.mk.length - 1)}` : ""),
    o.rw ? o.rw + " ₴" : "",
  ]
    .filter(Boolean)
    .join(" · ");
// куди вести на мапі: [x, y, підпис]
function taskPt(id) {
  if (isOrd(id)) {
    const o = S.orders[id];
    return o.x === undefined ? null : [o.x, o.y, ordName(o, 22)];
  }
  const P = MAP.qpts[id] || [];
  return P[Math.min(S.quests[id].step, P.length - 1)] || null;
}
// пульсуюче коло навколо місця завдання; q — масштаб
const taskPulse = (x, y, q) =>
  `<circle cx="${x}" cy="${y}" r="${30 * q}" fill="none" stroke="#ffb347" stroke-width="${3 * q}"><animate attributeName="r" values="${22 * q};${38 * q};${22 * q}" dur="1.8s" repeatCount="indefinite"/></circle>`;
// середина пульсуючої мітки: у завдань лідера — значок виду, у сюжетних — крапка
function taskDot(id, p, q) {
  const o = isOrd(id) && S.orders[id],
    t = o && o.mk && Object.keys(MK)[o.mk[0][0]];
  return t && t !== "point" ? mkIcon({ x: p[0], y: p[1], t }, q * 1.1) : `<circle cx="${p[0]}" cy="${p[1]}" r="${8 * q}" fill="#ffb347"/>`;
}
// «x,y,вид;x,y,вид» → [[вид, x, y], …]; у старих кодах виду немає
function ordMkRead(ps) {
  return (ps || "")
    .split(";")
    .map(q => q.split(","))
    .filter(([x, y]) => x && y && +x >= 0 && +x <= 1000 && +y >= 0 && +y <= 1500)
    .slice(0, ORD_MK)
    .map(([x, y, t]) => [MK[Object.keys(MK)[t]] ? +t : Object.keys(MK).indexOf("point"), +x, +y]);
}
function ordMark(k, o) {
  const L = (S.marks = S.marks || []),
    T = Object.keys(MK);
  if (o.x === undefined || L.some(m => m.ord === k)) return;
  (o.mk || [[T.indexOf("point"), o.x, o.y]]).forEach(([t, x, y], i) => {
    const m = {
      id: mId(),
      t: T[t] || "point",
      ord: k,
      x,
      y,
      n: i ? "" : o.t.length > 22 ? o.t.slice(0, 21) + "…" : o.t,
      txt: o.t,
      at: o.at,
    };
    if (o.by) {
      m.by = o.by;
      m.from = "ord";
    }
    L.push(m);
  });
}
function ordTake(id) {
  const [pid, f, cs, n, atp, ...tx] = id.split("~"),
    [atr, ps] = atp.split("@"),
    [att, rw] = atr.split("$"),
    [at, to] = att.split(">"),
    mks = ordMkRead(ps),
    fac = FACS[+f],
    text = tx.join("~").trim();
  if (!text) return { e: "Завдання пошкоджено" };
  if (!fac || S.faction !== fac) return { e: `Це завдання іншої фракції (${fac || "невідома"})` };
  if (to && to !== MY_ID) return { e: "Це завдання для іншого бійця" };
  ldKnow(pid, fac);
  const k = "ORD-" + n;
  S.orders = S.orders || {};
  if (!S.orders[k]) {
    const o = (S.orders[k] = { t: text.slice(0, 160), by: cs || pid, at, f: fac, nw: 1 });
    if (+rw > 0) o.rw = Math.floor(+rw);
    if (to) o.me = 1;
    if (mks.length) {
      o.mk = mks;
      [, o.x, o.y] = mks[0];
      ordMark(k, o);
      if (cur !== "map") mark("map");
    }
    log("Завдання від лідера: " + (cs || pid));
    mark("journal");
    findTone();
  }
  save();
  draw();
  if (!ldNet) {
    tab("journal");
    ordOpen(k);
  }
  return { ok: "Завдання: " + text + (+rw > 0 ? `\nВинагорода: ${Math.floor(+rw)} ₴` : "") };
}
function ordOpen(k) {
  jSel = k;
  jOpen = true;
  jKey = "";
  delete S.orders[k].nw;
  save();
  drawJ();
}
// рядок у списку завдань
function ordRow(id, trk) {
  const o = S.orders[id];
  return `<div class="jrow${id === trk ? " tr" : ""}"><button class="item ${o.done ? "ok" : ""}" data-q="${id}"><span class="ic"><b>${o.done ? "✓" : "!"}</b></span><span><div class="tt">${ordName(o)}</div><div class="ss">${o.nw ? "Нове · " : ""}${o.done ? "Від лідера: " + esc(o.by) + " · виконано" : ordInfo(o)}</div></span></button>${o.done ? "" : `${trkBtn(id, trk)}`}</div>`;
}
const ordMkHtml = o =>
  (o.mk || [[Object.keys(MK).indexOf("point"), o.x, o.y]])
    .map(
      ([t, x, y]) =>
        `<div class="omk"><svg viewBox="-16 -16 32 32">${mkIcon({ x: 0, y: 0, t: Object.keys(MK)[t] }, 1)}</svg><span>${mkN(t)}<small>${cellOf(x, y) ? "квадрат " + cellOf(x, y) : "поза сіткою"}</small></span></div>`,
    )
    .join("");
function ordHtml(id, trk) {
  const o = S.orders[id],
    pt = o.x !== undefined;
  return `<div class="hero"><h2>${o.me ? "Особисте завдання" : "Завдання від лідера"}</h2><div class="sub">${esc(o.by)} · ${esc(o.at)} · <em>${o.done ? "виконано" : id === trk ? "відстежується" : "у списку"}</em></div></div>
    <div class="pad"><div class="lbl" style="margin-top:0">Що зробити:</div><div class="desc" style="overflow-wrap:anywhere">${esc(o.t)}</div>
    ${pt ? `<div class="lbl">На мапі:</div>${ordMkHtml(o)}` : ""}
    ${o.rw ? `<span class="reward">Винагорода: ${o.rw} ₴</span><div class="note">Виконай, покажи доказ лідеру, і він видасть гроші.</div>` : ""}
    <div class="row" style="margin-top:14px">${o.done ? `<button class="btn" type="button" data-odel style="flex:1">Видалити</button><button class="btn" type="button" data-oback style="flex:1">Повернути в роботу</button>` : `<button class="btn" type="button" data-odone style="flex:1">Виконано</button>`}</div></div>
    <div class="backbar"><button class="btn back">← До завдань</button>${o.done ? "" : `${trkBig(id, trk)}`}</div>`;
}
// кнопки у вікні завдання; true — натиснуто нашу
function ordClick(e) {
  const o = isOrd(jSel) && S.orders[jSel];
  if (!o) return false;
  if (e.target.closest("[data-odone]")) {
    o.done = hhmm();
    S.marks = (S.marks || []).filter(m => m.ord !== jSel);
    if (S.trk === jSel) S.trk = "";
    log("Завдання лідера виконано: " + ordName(o, 40));
  } else if (e.target.closest("[data-oback]")) {
    delete o.done;
    ordMark(jSel, o);
  } else if (e.target.closest("[data-odel]")) {
    delete S.orders[jSel];
    jOpen = false;
  } else return false;
  jKey = "";
  save();
  draw();
  return true;
}

// ===== src/js/screens/leader.js
// ---------- лідер фракції та заступник ----------
// Заступник (S.deputy) уміє все, що й лідер, окрім виключення з фракції та призначення заступників. Список S.squad спільний для лідера й заступників: sqSync.
// Коди: KICK ID~фракція~номер · DEP ID~фракція~номер~1|0 · ORD (завдання лідера) ID автора~фракція~позивний~номер~час~текст · FMP — як MRK, але від лідера бійцям.
// лідер МСОП водночас торговець: роль діє, доки він лідер
function isTr() {
  return !!S.trader || S.leader === "МСОП";
}
function cmdFac() {
  return S.leader || (S.deputy && S.deputy === S.faction ? S.deputy : "");
}
function noteN() {
  return Object.keys(S.notes).filter(k => !S.notes[k].by).length;
}
const facN = () => Math.max(0, FACS.indexOf(cmdFac())),
  ldNo = () => {
    S.payN++;
    save();
    return MY_ID + S.payN;
  };
function squad() {
  const f = cmdFac();
  if (f && S.squadF !== f) {
    S.squadF = f;
    S.squad = [];
  }
  return (S.squad = S.squad || []);
}
// запис: id, cs, at, dep — заступник, out — виключено (код або 1), del — прибрано зі списку, u — час останньої зміни
const sqLive = () => squad().filter(m => !m.del),
  sqIn = () => sqLive().filter(m => !m.out);
function sqTouch(m) {
  m.u = Date.now();
  ldKey = "";
  save();
  clearTimeout(sqTm);
  sqTm = setTimeout(sqSync, 1200);
}
function sqAdd(id, cs, join) {
  const L = squad(),
    o = L.find(m => m.id === id),
    nm = String(cs || "").slice(0, 24);
  if (o) {
    const back = !!(o.del || (join && o.out));
    if (!back && (!nm || o.cs === nm)) return false;
    if (nm) o.cs = nm;
    if (back) {
      o.at = hhmm();
      o.dep = false;
      delete o.del;
      if (join) delete o.out;
    }
    sqTouch(o);
    return back;
  }
  const m = { id, cs: nm, at: hhmm() };
  L.unshift(m);
  sqTouch(m);
  return true;
}
// Спільний список через Google-таблицю. Перемагає новіша зміна кожного запису, тому телефони можуть міняти список незалежно, навіть без зв'язку.
let sqTm = 0,
  sqBusy = false,
  sqAt = 0,
  sqMsg = "";
const sqPack = L => L.map(m => [m.id, m.cs || "", m.at || "", (m.dep ? 1 : 0) + (m.out ? 2 : 0) + (m.del ? 4 : 0), m.u || 1]);
function sqMerge(rows) {
  const L = squad();
  let ch = false;
  for (const r of rows) {
    if (!Array.isArray(r) || !/^[A-Z0-9]{3,8}$/.test(r[0])) continue;
    const [id, cs, at, f, u] = r;
    let o = L.find(m => m.id === id);
    if (o && (o.u || 1) >= +u) continue;
    if (!o) L.push((o = { id }));
    ch = true;
    o.cs = String(cs).slice(0, 24);
    o.at = String(at).slice(0, 5);
    o.u = +u;
    o.dep = !!(f & 1);
    if (f & 2) o.out = o.out || 1;
    else delete o.out;
    if (f & 4) o.del = 1;
    else delete o.del;
  }
  return ch;
}
async function sqSync() {
  const fac = cmdFac(),
    say = t => {
      sqMsg = t;
      if ($("ldSy")) $("ldSy").textContent = t;
    };
  if (!fac || S.sim || sqBusy) return;
  if (!navigator.onLine) return say("Немає інтернету. Список оновиться, щойно з'явиться зв'язок.");
  const key = GAME_KEY,
    url = TABLE_URL;
  sqBusy = true;
  $("ldSyB").disabled = true;
  say("Синхронізую…");
  const game = `${GAME}#sq${FACS.indexOf(fac)}`;
  try {
    const r = await (await fetch(`${url}?cfg=1&game=${encodeURIComponent(game)}&t=${Date.now()}`)).json();
    if (!r.ok) throw 0;
    if (cmdFac() !== fac) return;
    const rem = r.cfg && Array.isArray(r.cfg.l) ? r.cfg.l : [];
    const ch = sqMerge(rem);
    if (ch) {
      ldKey = "";
      save();
    }
    const by = q => JSON.stringify([...q].sort((a, b) => (a[0] < b[0] ? -1 : 1)));
    let out = sqPack(squad());
    if (JSON.stringify(out).length > 8300) {
      const old = squad()
        .filter(m => m.del || m.out)
        .sort((a, b) => (a.u || 0) - (b.u || 0));
      while (old.length && JSON.stringify(out).length > 8300) {
        const x = old.shift();
        S.squad = squad().filter(m => m !== x);
        out = sqPack(squad());
      }
    }
    if (by(out) !== by(rem)) {
      const cfg = { l: out },
        sg = await hmac16(key, "cfg:" + game + "|" + JSON.stringify(cfg)),
        w = await (await fetch(url, { method: "POST", body: JSON.stringify({ cfg, game, sig: sg }) })).json();
      if (!w.ok) throw 0;
    }
    sqAt = Date.now();
    say("Синхронізовано о " + hhmm());
    if (cur === "lead") drawLead();
  } catch {
    say("Не вдалося синхронізувати. КПК спробує ще раз сам.");
  } finally {
    sqBusy = false;
    $("ldSyB").disabled = false;
  }
}
$("ldSyB").onclick = () => {
  if (S.sim) return ($("ldSy").textContent = "У симуляторі список не синхронізується");
  sqSync();
};
setInterval(sqSync, 60000);
setTimeout(sqSync, 4500);
addEventListener("online", () => setTimeout(sqSync, 800));
// через інтернет — та сама черга, що й для команд організатора; гравець отримає, коли його КПК матиме зв'язок
const ldWrap = raw => {
  const p = raw.split("|"),
    q = `L~${p[1]}~${p[2]}`;
  return `MARS|CMD|${q}|${sig("LDR" + q)}`;
};
function ldOpen(raw) {
  const p = String(raw).split("|");
  if (p.length !== 4 || !p[2].startsWith("L~") || sig("LDR" + p[2]) !== p[3]) return null;
  const [, k, ...r] = p[2].split("~");
  return ["KICK", "DEP", "ORD", "GIVE"].includes(k) ? mk(k, r.join("~")) : null;
}
async function ldSend(raw, ids, o) {
  const say = t => {
      o.n = t;
      if (qrO === o) qrDraw();
    },
    qrT = o.n;
  if (!ids.length || S.sim) return;
  if (!navigator.onLine) return say(qrT + " Інтернету зараз немає, тож покажи QR.");
  let ok = 0;
  say(qrT + " Надсилаю через інтернет…");
  for (const id of ids) {
    if (/^Надіслано/.test(await cmdSend(id, ldWrap(raw)))) ok++;
    say(`${qrT} Через інтернет надіслано: ${ok} з ${ids.length}.`);
  }
}
function kickTake(id, key) {
  const [pid, f] = id.split("~"),
    fac = FACS[+f];
  if (pid !== MY_ID) return { e: "Цей код виданий іншому гравцю" };
  if (S.used.includes(key)) return { e: "Цей код уже використано" };
  if (S.leader) return { e: "Лідера може зняти лише організатор" };
  if (!fac || S.faction !== fac) return { ok: `Ти вже не у фракції ${fac || ""}` };
  S.used.push(key);
  S.faction = "Вільні";
  S.deputy = "";
  log(`Тебе виключено з фракції ${fac}`);
  findTone();
  save();
  draw();
  return { ok: `Тебе виключено з фракції ${fac}.\nТепер ти Вільний` };
}
function depTake(id, key) {
  const [pid, f, , on] = id.split("~"),
    fac = FACS[+f];
  if (pid !== MY_ID) return { e: "Цей код виданий іншому гравцю" };
  if (S.used.includes(key)) return { e: "Цей код уже використано" };
  if (!fac || S.faction !== fac) return { e: `Спершу вступи у фракцію ${fac || ""}` };
  if (S.leader) return { e: "Ти вже лідер" };
  S.used.push(key);
  S.deputy = on === "1" ? fac : "";
  const m = on === "1" ? `Ти — заступник лідера фракції ${fac}\nТвій розділ — перший у «Модулях»` : "Ти більше не заступник лідера";
  log(m.split("\n")[0]);
  findTone();
  save();
  draw();
  if (on === "1") mark("more");
  return { ok: m };
}
let ldNet = false,
  ldKey = "",
  ldSel = null;
function leaderScan(raw) {
  const p = String(raw || "")
      .trim()
      .split("|"),
    c = $("joinCard"),
    fac = cmdFac();
  c.hidden = false;
  const fail = m => {
    c.style.borderLeftColor = "var(--red)";
    c.innerHTML = `<span style="color:#ff8a76">${esc(m)}</span>`;
  };
  if (!fac) return fail("Ти не лідер фракції і не заступник");
  if (p[0] === "MARS" && (p[1] === "MRK" || p[1] === "GIVE")) {
    const r = useCode(raw);
    return r.e ? fail(r.e) : (c.hidden = true);
  }
  if (p[0] !== "MARS" || p[1] !== "ID" || p.length !== 4)
    return fail("Це не код гравця. Підходять його ID-QR («Профіль» → «Мій QR») і мітки з мапи");
  if (sig(p[1] + p[2]) !== p[3]) return fail("ПІДРОБКА: підпис не збігається");
  const [pid, ...nm] = p[2].split("."),
    full = nm.join("."),
    cs = idName(full),
    g = (full.match(/~(\d)$/) || [])[1],
    now = g === undefined ? "" : FACS[+g];
  if (pid === MY_ID) return fail("Це твій власний ID");
  const head = `<div style="font:500 18px var(--fh, Oswald),sans-serif;color:#fff">${esc(cs)} <span class="note">· ID ${esc(pid)}</span></div>`;
  if (now === fac) {
    const was = squad().find(m => m.id === pid && m.out && !m.del);
    if (was) {
      c.style.borderLeftColor = "var(--red)";
      c.innerHTML =
        head +
        `<div class="note">Цього гравця виключено, але його КПК ще не отримав команду.${S.leader ? " Покажи йому QR виключення: він у списку нижче." : " QR виключення може показати лідер."}</div>`;
      ldSel = pid;
      ldKey = "";
      return drawLead();
    }
    const add = sqAdd(pid, cs);
    ldSel = pid;
    save();
    c.style.borderLeftColor = "var(--ok)";
    c.innerHTML = head + `<div class="note">${add ? "Це твій боєць. Додано у список." : "Це твій боєць, він уже у списку."}</div>`;
    ldKey = "";
    return drawLead();
  }
  c.style.borderLeftColor = "var(--or)";
  const q = QUESTS[STORY[fac]];
  c.innerHTML =
    head +
    `<div class="note">${now ? "Зараз: " + esc(now) + ". " : ""}Прийняти у фракцію ${esc(fac)}?${q ? ` Разом із цим гравець отримає завдання «${esc(q.n)}».` : ""}</div><button class="btn am" id="joinBtn" style="width:100%;margin-top:10px">Прийняти</button>`;
  let code = "";
  $("joinBtn").onclick = () => {
    if (!code) {
      S.payN++;
      code = mk("JOIN", `${facN()}.${pid}.${S.payN}.${MY_ID}`);
      sqAdd(pid, cs, true);
      log(`Прийнято у фракцію: ${cs} (${pid})`);
      tone(1200, 0.1);
      save();
      drawLead();
      $("joinBtn").textContent = "Показати QR ще раз";
    }
    qrShow(
      {
        h: "Прийняття у фракцію",
        t: cs || pid,
        n: "Новачок сканує цей QR кнопкою «Сканувати» у своєму Профілі. Спрацює один раз і лише для нього. Сюжетне завдання фракції він отримає одразу.",
      },
      [{ raw: code }],
    );
  };
}
$("leadScan").onclick = () => scanLive(d => leaderScan(d));
function drawLead() {
  const fac = cmdFac();
  if (!fac) return;
  ksDraw();
  const L = sqLive(),
    inf = infoIds(),
    key = JSON.stringify([fac, S.leader, L, ldSel, S.ordOut, (S.marks || []).length, inf]);
  if (key === ldKey) return;
  ldKey = key;
  $("ldInfo").innerHTML = infoHtml(inf);
  const inN = sqIn().length;
  $("ldT").textContent = S.leader ? "Лідер фракції" : "Заступник лідера";
  $("leadSub").textContent = `${fac} · у списку: ${inN}`;
  $("ldN").textContent = inN;
  $("ldList").innerHTML =
    L.map(m => {
      const on = m.id === ldSel;
      return `<div class="ldm ${m.out ? "out" : ""}"><button type="button" class="h" data-lm="${esc(m.id)}"><span><b>${esc(m.cs || m.id)}</b><small>ID ${esc(m.id)} · ${m.out ? "виключено о" : "у списку з"} ${esc(m.at)}</small></span>${m.id === MY_ID ? "<em>ти</em>" : m.out ? "<em>виключено</em>" : m.dep ? "<em>заступник</em>" : ""}</button>${!on || m.id === MY_ID ? "" : `<div class="a">${m.out ? `${S.leader ? `<button class="btn" type="button" data-la="kqr">Показати QR</button>` : ""}<button class="btn" type="button" data-la="del">Прибрати зі списку</button>` : `<button class="btn am" type="button" data-la="ord">Дати завдання</button><button class="btn" type="button" data-la="pay">Заплатити</button>${S.leader ? `<button class="btn" type="button" data-la="dep">${m.dep ? "Зняти заступника" : "Зробити заступником"}</button><button class="btn rd" type="button" data-la="kick">Виключити</button>` : ""}`}</div>`}</div>`;
    }).join("") || `<div class="note">Список порожній. Скануй ID-QR: новачків приймеш, а своїх просто додаси.</div>`;
  $("ldOrders").innerHTML = (S.ordOut || []).length
    ? `<div class="grp">Дані завдання</div>` +
      S.ordOut
        .map(
          (o, i) =>
            `<div class="ldm"><button type="button" class="h" data-lo="${i}"><span><b style="font-size:15px">${esc(o.t)}</b><small>${esc(o.at)} · ${o.to ? "для: " + esc(o.toN || o.to) : "усій фракції"}${o.x === undefined ? "" : " · " + (cellOf(o.x, o.y) || "місце на мапі")} · торкнись, щоб показати QR</small></span></button>${o.rw && S.leader ? `<div class="a orw"><button class="btn${o.pd ? "" : " am"}" type="button" data-rw="${i}">${o.pd ? "Видати ще" : "Видати нагороду"} · ${o.rw} ₴</button>${o.pd ? `<small>Видано: ${esc(o.pd.join(", "))}</small>` : ""}</div>` : ""}</div>`,
        )
        .join("")
    : "";
}
$("ldList").onclick = e => {
  const h = e.target.closest("[data-lm]"),
    a = e.target.closest("[data-la]"),
    m = squad().find(x => x.id === ldSel);
  if (h) {
    ldSel = ldSel === h.dataset.lm ? null : h.dataset.lm;
    return drawLead();
  }
  if (!a || !m) return;
  const nm = m.cs || m.id,
    d = a.dataset.la;
  const go = { ord: () => ordForm(m.id), pay: () => payOpen({ to: m.id, name: m.cs, amt: 0, bill: 0, what: "" }) }[d];
  if (go) return go();
  if (d === "del") {
    m.del = 1;
    ldSel = null;
    sqTouch(m);
    return drawLead();
  }
  if (!S.leader) return; // призначати заступника й виключати може лише лідер
  if (d === "dep") {
    const on = !m.dep,
      raw = mk("DEP", `${m.id}~${facN()}~${ldNo()}~${on ? 1 : 0}`);
    m.dep = on;
    sqTouch(m);
    drawLead();
    const o = qrShow(
      {
        h: on ? "Призначення заступником" : "Зняття заступника",
        t: nm,
        n: "Гравець сканує цей QR кнопкою «Сканувати» у своєму Профілі. Код лише для нього.",
      },
      [{ raw }],
    );
    return ldSend(raw, [m.id], o);
  }
  if (d === "kick" && !sure(`Виключити ${nm} з фракції ${cmdFac()}?`)) return;
  const fresh = d === "kick" || m.out === 1;
  if (fresh) {
    m.out = mk("KICK", `${m.id}~${facN()}~${ldNo()}`);
    m.dep = false;
    if (d === "kick") m.at = hhmm();
    if (d === "kick") log(`Виключено з фракції: ${nm} (${m.id})`);
    sqTouch(m);
    drawLead();
  }
  if (!m.out) return;
  const o = qrShow(
    { h: "Виключення з фракції", t: nm, n: "Без інтернету гравець має відсканувати цей QR. Доти його КПК показує стару фракцію." },
    [{ raw: m.out }],
  );
  if (fresh) ldSend(m.out, [m.id], o);
};
$("ldMap").onclick = () => {
  const C = marksCodes("FMP", S.marks || []),
    n = $("ldNote");
  if (!C.length) {
    n.textContent = "На твоїй мапі ще немає міток. Постав їх у вкладці «Мапа» й повертайся.";
    return;
  }
  qrShow(
    {
      h: "Мапа для фракції",
      n: "Бійці відкривають «Профіль» → «Сканувати», і твої мітки з'являються на їхній мапі. Код підходить усім у фракції.",
    },
    C,
  );
};
$("ldOrders").onclick = e => {
  const rw = e.target.closest("[data-rw]");
  if (rw) return ksOpen("rw", S.ordOut[+rw.dataset.rw]);
  const b = e.target.closest("[data-lo]");
  if (b) {
    const o = S.ordOut[+b.dataset.lo];
    qrShow(ordO(o), [{ raw: ordRaw(o) }]);
  }
};
let leaveArm = 0;
$("leave").onclick = () => {
  const b = $("leave");
  $("pfErr").textContent = "";
  if (S.faction === "Вільні") return ($("pfErr").textContent = "Ти й так Вільний");
  if (S.leader) return ($("pfErr").textContent = "Лідер не може покинути фракцію — звернись до організатора");
  if (Date.now() - leaveArm < 3000) {
    leaveArm = 0;
    b.textContent = "Покинути фракцію";
    log(`Покинув фракцію ${S.faction}`);
    S.faction = "Вільні";
    S.deputy = "";
    save();
    draw();
    return;
  }
  leaveArm = Date.now();
  b.textContent = "Натисни ще раз — стати Вільним";
  setTimeout(() => {
    if (Date.now() - leaveArm >= 2900) b.textContent = "Покинути фракцію";
  }, 3000);
};

// ===== src/js/screens/task-form.js
// ---------- лідер дає завдання: кому, текст, мітки на мапі, винагорода ----------
// Мітки завдання: o.mk = [[номер виду, x, y], …], до ORD_MK. Перша — головна, її місце ще й в o.x/o.y (так її розуміють і старі версії).
const ORD_MK = 6;
const mkN = i => (MK[Object.keys(MK)[i]] || MK.point)[0];
let ordMks = [],
  pickTy = 0;
const ordRaw = o =>
    mk(
      "ORD",
      `${MY_ID}~${facN()}~${mkCln(S.prof.cs).slice(0, 20)}~${o.n}~${o.at}${o.to ? ">" + o.to : ""}${o.rw ? "$" + o.rw : ""}${ordMkRaw(o)}~${o.t}`,
    ),
  ordMkRaw = o => (o.mk ? "@" + o.mk.map(([t, x, y]) => `${x},${y},${t}`).join(";") : o.x === undefined ? "" : `@${o.x},${o.y}`),
  ordO = o => ({
    h: o.to ? "Завдання для бійця" : "Завдання для фракції",
    t:
      (o.to ? (o.toN || o.to) + ": " : "") +
      o.t +
      (o.x === undefined ? "" : ` · ${cellOf(o.x, o.y) || "місце на мапі"}`) +
      (o.rw ? ` · ${o.rw} ₴` : ""),
    n: o.to
      ? "Код прийме лише цей боєць: кнопка «Сканувати» в Профілі. Завдання з'явиться в його розділі «Завдання»."
      : "Боєць сканує QR кнопкою «Сканувати» в Профілі, і завдання з'являється в його розділі «Завдання».",
  });
const ordPosDraw = () => {
  $("ordPosT").textContent = ordMks.length
    ? `Мітки (${ordMks.length}): ` + ordMks.map(([t, x, y]) => mkN(t) + (cellOf(x, y) ? " " + cellOf(x, y) : "")).join(", ")
    : "Поставити мітки на мапі";
  $("ordPosX").hidden = !ordMks.length;
  $("ordPos").classList.toggle("am", !!ordMks.length);
};
function ordForm(to = "") {
  ordMks = [];
  ordPosDraw();
  $("ordTo").innerHTML =
    `<option value="">Уся фракція</option>` +
    sqIn()
      .filter(m => m.id !== MY_ID)
      .map(m => `<option value="${esc(m.id)}">${esc(m.cs || m.id)}</option>`)
      .join("");
  $("ordTo").value = to;
  $("ordTx").value = $("ordRw").value = "";
  $("ordRwB").hidden = !S.leader;
  $("ordRwT").textContent = `Винагорода ${ksFrom(S.leader)}, ₴ (необов'язково)`;
  $("ordErr").textContent = "";
  $("ordBox").hidden = false;
  if (to) $("ordTx").focus();
}
$("ldOrd").onclick = () => ordForm();
$("ordNo").onclick = () => {
  $("ordBox").hidden = true;
};
// ---- вибір міток на мапі: вид → дотик по мапі; дотик по мітці прибирає її ----
$("ordPos").onclick = () => {
  $("ordTx").blur();
  $("ordBox").hidden = true;
  mPick = ordMks.map(q => [...q]);
  pickTy = Object.keys(MK).indexOf("point");
  mRul = null;
  mSel = mCur = null;
  pickDraw();
  tab("map");
};
$("ordPosX").onclick = () => {
  ordMks = [];
  ordPosDraw();
};
function pickDraw() {
  $("pickTy").innerHTML = Object.keys(MK)
    .map(
      (t, i) =>
        `<button type="button" data-pt="${i}" class="${i === pickTy ? "on" : ""}" aria-pressed="${i === pickTy}"><svg viewBox="-16 -16 32 32">${mkIcon({ x: 0, y: 0, t }, 1)}</svg>${MK[t][0]}</button>`,
    )
    .join("");
  $("pickOk").textContent = mPick && mPick.length ? `Готово · ${mkPl(mPick.length)}` : "Готово";
}
$("pickTy").onclick = e => {
  const b = e.target.closest("[data-pt]");
  if (!b) return;
  pickTy = +b.dataset.pt;
  pickDraw();
  mMsg(mkN(pickTy) + ": торкнись місця на мапі");
};
function pickTap(x, y, k) {
  const i = mPick.findIndex(q => Math.hypot(q[1] - x, q[2] - y) < 24 * k);
  if (i >= 0) mMsg(`Прибрано: ${mkN(mPick.splice(i, 1)[0][0])}`);
  else if (mPick.length >= ORD_MK) mMsg(`Не більше ${ORD_MK} міток на одне завдання`);
  else {
    const c = [Math.max(0, Math.min(1000, x)), Math.max(0, Math.min(1500, y))].map(Math.round);
    mPick.push([pickTy, ...c]);
    mMsg(mkN(pickTy) + (cellOf(...c) ? " · квадрат " + cellOf(...c) : ""));
  }
  pickDraw();
  drawMap(true);
}
{
  const back = () => {
    mPick = null;
    tab("lead");
    ordPosDraw();
    $("ordBox").hidden = false;
  };
  $("pickNo").onclick = back;
  $("pickOk").onclick = () => {
    ordMks = mPick || [];
    back();
  };
}
$("ordGo").onclick = () => {
  const bad = t => ($("ordErr").textContent = t),
    t = $("ordTx").value.replace(/[|~]/g, " ").replace(/\s+/g, " ").trim().slice(0, 160);
  if (t.length < 3) return bad("Напиши, що треба зробити");
  if (!cmdFac()) return;
  const rw = S.leader ? Math.floor(+$("ordRw").value) || 0 : 0,
    to = sqIn().find(m => m.id === $("ordTo").value);
  if (rw < 0) return bad("Сума не може бути від'ємною");
  if (rw > 0 && rw > ksGet().bal) return bad(`Не вистачає: ${ksGet().bal} ₴`);
  const o = { t, at: hhmm(), n: ldNo() };
  if (rw) o.rw = rw;
  if (to) {
    o.to = to.id;
    o.toN = to.cs;
  }
  if (ordMks.length) {
    o.mk = ordMks;
    [, o.x, o.y] = ordMks[0];
    ordMark("ORD-" + o.n, o);
  }
  S.ordOut = [o, ...(S.ordOut || [])];
  S.ordOut = S.ordOut.filter((q, i) => i < 5 || (q.rw && !q.pd && i < 15)); // невиплачені нагороди не губляться
  log("Завдання фракції: " + t);
  save();
  drawLead();
  $("ordBox").hidden = true;
  const raw = ordRaw(o),
    ids = to
      ? [to.id]
      : sqIn()
          .map(m => m.id)
          .filter(q => q !== MY_ID);
  ldSend(raw, ids, qrShow(ordO(o), [{ raw }]));
};

// ===== src/js/screens/finder.js
// ---------- пошук маячків (лише організатор) ----------
// Датчик міряє тільки силу сигналу. Напрямок рахує КПК: датчик на грудях, організатор обертається,
// тіло заступає сигнал ззаду, тож найсильніший він там, де маячок попереду. Сила за 12 секторами → хвиля з одним піком → стрілка.
const FW = 45000;
let fB = {},
  fSel = null,
  fPin = false,
  fRaf = 0,
  fTm = 0,
  fShow = 0;
const fName = k => {
  const [t, l, n] = k.split("|");
  return t === "B" ? "База: " + (SENS_FAC[l - 1] || "?") + " · №" + n : (BKIND[t] || "Маячок") + " · №" + n;
};
function fOn() {
  return !!(sensDev && sensDev.gatt && sensDev.gatt.connected);
}
const fComp = () => Date.now() - compAt < 3000;
function fIn(p) {
  const now = Date.now();
  if (p.length !== 4 || !BKIND[p[0]]) return;
  const k = p.slice(0, 3).join("|"),
    r = +p[3];
  if (!isFinite(r)) return;
  const b = (fB[k] = fB[k] || { s: [], a: [], brg: null });
  b.r = r;
  b.t = now;
  b.s.push([now, r]);
  b.s = b.s.filter(x => now - x[0] < 12000);
  if (fComp()) {
    b.a.push([now, compT, r]);
    b.a = b.a.filter(x => now - x[0] < FW);
    fCalc(b, now);
  }
  if (!fPin && (!fSel || !fB[fSel] || now - fB[fSel].t > 4000)) fSel = k;
  fDraw();
}
function fBins(b) {
  const m = Array.from({ length: 12 }, () => []);
  b.a.forEach(x => m[Math.floor(((x[1] + 15) % 360) / 30) % 12].push(x));
  return m.map(l => (l.length ? l.reduce((q, x) => q + x[2], 0) / l.length : null));
}
function fCalc(b, now) {
  const m = fBins(b),
    I = m.map((v, i) => (v === null ? -1 : i)).filter(i => i >= 0);
  b.cov = I.length;
  if (I.length < 10) return;
  // найменші квадрати: r = a + c·cos θ + d·sin θ
  const M = [
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ];
  I.forEach(i => {
    const t = (i * Math.PI) / 6,
      f = [1, Math.cos(t), Math.sin(t)];
    f.forEach((x, r) => {
      f.forEach((y, c) => (M[r][c] += x * y));
      M[r][3] += x * m[i];
    });
  });
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++)
      if (j !== i) {
        const q = M[j][i] / M[i][i];
        for (let c = i; c < 4; c++) M[j][c] -= q * M[i][c];
      }
  const [a, c, d] = M.map((r, i) => r[3] / r[i]),
    amp = Math.hypot(c, d),
    er = Math.sqrt(
      I.reduce((q, i) => {
        const t = (i * Math.PI) / 6;
        return q + (m[i] - a - c * Math.cos(t) - d * Math.sin(t)) ** 2;
      }, 0) / I.length,
    );
  b.flat = amp < 1.8 || amp < er * 0.9;
  b.brg = b.flat ? null : ((Math.atan2(d, c) * 180) / Math.PI + 360) % 360;
  b.at = now;
  b.r0 = a;
}
function fTrend(b) {
  const now = Date.now(),
    av = (f, t) => {
      const l = b.s.filter(x => now - x[0] >= f && now - x[0] < t);
      return l.length > 1 ? l.reduce((q, x) => q + x[1], 0) / l.length : null;
    },
    a = av(0, 3000),
    o = av(6000, 11000);
  return a === null || o === null ? "" : a - o > 3 ? " Сигнал сильнішає." : o - a > 3 ? " Сигнал слабшає." : "";
}
const fNear = r => (r >= -45 ? "Дуже близько, дивись навколо." : r >= -65 ? "Уже поруч." : "Ще далеко.");
function fDraw() {
  if (cur !== "find") return;
  const now = Date.now(),
    b = fSel && fB[fSel],
    live = b && now - b.t < 5000;
  let t,
    x,
    c = "";
  $("fConn").hidden = !!S.sim || sensWant || !btOk();
  $("fDb").textContent = live ? String(Math.round(b.r)).replace("-", "−") : "—";
  $("fDbU").textContent = live ? "дБм" : "";
  if (S.sim) [t, x] = ["Увімкнено симулятор", "Справжній датчик зараз не читається. Заверши симуляцію."];
  else if (!fOn())
    [t, x] = sensWant
      ? ["З'єднуюсь із датчиком…", ""]
      : btOk()
        ? ["Датчик не під'єднано", "Без датчика КПК не чує маячків."]
        : ["Тут немає Bluetooth", "Маячки чути лише через датчик. Відкрий КПК у Chrome на Android або в Bluefy на iPhone."];
  else if (!live) [t, x] = ["Маячків не чути", "Пройдись територією, доки тут з'явиться сигнал."];
  else if (!fComp())
    [t, x, c] = ["Компас телефона мовчить", fNear(b.r) + fTrend(b) + " Стрілки не буде, йди туди, де сигнал сильніший.", "warn"];
  else if (!b.at)
    [t, x] = [
      `Обернись на місці: ${Math.round(Math.min(10, b.cov || 0) * 10)} %`,
      "Притисни датчик до грудей, телефон тримай перед собою. Повільно, повне коло за 20–30 секунд.",
    ];
  else if (b.flat)
    [t, x, c] = [
      "Напрямок не зрозумілий",
      "Сигнал звідусіль однаковий. " + fNear(b.r) + " Відійди на кілька кроків і обернись ще раз.",
      "warn",
    ];
  else {
    const d = ((((b.brg - compT) % 360) + 540) % 360) - 180,
      q = Math.abs(d);
    t = q < 25 ? "Іди прямо" : q > 150 ? "Маячок позаду" : d > 0 ? "Маячок праворуч" : "Маячок ліворуч";
    c = "good";
    x = fNear(b.r) + fTrend(b) + (now - b.at > 40000 || Math.abs(b.r - b.r0) > 14 ? " Обернись ще раз, щоб уточнити стрілку." : "");
  }
  if ($("fT").textContent !== t) $("fT").textContent = t;
  if ($("fS").textContent !== x) $("fS").textContent = x;
  $("fBox").className = "dst " + c;
  $("fNew").hidden = !(live && b.at);
  const m = live ? fBins(b) : [],
    v = m.filter(q => q !== null),
    lo = Math.min(...v),
    hi = Math.max(...v),
    P = (a, r) => {
      const w = (a * Math.PI) / 180;
      return (Math.sin(w) * r).toFixed(1) + " " + (-Math.cos(w) * r).toFixed(1);
    };
  $("fSec").innerHTML = m
    .map((q, i) => {
      if (q === null) return "";
      const k = hi - lo < 1 ? 0.5 : (q - lo) / (hi - lo),
        r = 70 + 30 * k;
      return `<path d="M${P(i * 30 - 13, 66)}L${P(i * 30 - 13, r)}A${r} ${r} 0 0 1 ${P(i * 30 + 13, r)}L${P(i * 30 + 13, 66)}A66 66 0 0 0 ${P(i * 30 - 13, 66)}Z" fill="#e9e4da" opacity="${(0.25 + 0.6 * k).toFixed(2)}"/>`;
    })
    .join("");
  const L = Object.keys(fB)
      .filter(k => now - fB[k].t < 60000)
      .sort((a, z) => fB[z].t - fB[a].t)
      .slice(0, 6),
    h = L.length
      ? '<div class="grp">Почуті маячки</div>' +
        L.map(k => {
          const a = Math.round((now - fB[k].t) / 1000);
          return `<button type="button" class="fli ${k === fSel ? "on" : ""}" data-fk="${esc(k)}"><span>${esc(fName(k))}</span><em>${Math.round(fB[k].r)} дБм${a > 4 ? " · " + a + " с тому" : ""}</em></button>`;
        }).join("")
      : "";
  if ($("fList").innerHTML !== h && !$("fList").matches(":active")) $("fList").innerHTML = h;
}
function fLoop() {
  fRaf = 0;
  if (cur !== "find") return;
  const b = fSel && fB[fSel],
    ok = b && b.brg !== null && Date.now() - b.t < 5000 && fComp();
  $("fRing").setAttribute("transform", `rotate(${(-compT).toFixed(1)})`);
  $("fArr").setAttribute("opacity", ok ? 1 : 0);
  if (ok) {
    const d = ((((b.brg - compT - fShow) % 360) + 540) % 360) - 180;
    fShow = (fShow + d * 0.2) % 360;
    $("fArr").setAttribute("transform", `rotate(${fShow.toFixed(1)})`);
  }
  fRaf = requestAnimationFrame(fLoop);
}
function fStart() {
  fB = {};
  fSel = null;
  fPin = false;
  if (!S.sim) {
    sensNear = 0;
    sensSet("clear");
  }
  compOn();
  clearInterval(fTm);
  fTm = setInterval(fDraw, 500);
  fDraw();
  if (!fRaf) fRaf = requestAnimationFrame(fLoop);
}
$("gFind").addEventListener("click", motOn);
$("fNew").onclick = () => {
  const b = fB[fSel];
  if (b) {
    b.a = [];
    b.at = 0;
    b.cov = 0;
    b.brg = null;
  }
  fDraw();
};
$("fConn").onclick = () => sensConnect();
$("fList").onclick = e => {
  const b = e.target.closest("[data-fk]");
  if (!b) return;
  fSel = b.dataset.fk;
  fPin = true;
  fDraw();
};

// ===== src/js/screens/simulator.js
// ---------- симулятор полігону (лише організатор) ----------
// Працює на окремому тестовому гравцеві: справжній стан лежить у kpk-sim-snap і повертається після завершення.
const SIM_SNAP = "kpk-sim-snap",
  SIM_KEEP = ["compOff", "cfg", "map", "mapD", "pubV", "sensOff", "sensAuto", "prof", "payN", "lb", "snd", "ksCfg"];
let simB = null,
  simN = 0; // simB — уявний маяк { k, t: тип, l: рівень, r: дБм }
const simKeep = () => Object.fromEntries(SIM_KEEP.filter(k => S[k] !== undefined).map(k => [k, S[k]]));
const simId = () => "SIM" + Date.now().toString(36) + ++simN;
function simClean() {
  simB = null;
  sensSeen = 0;
  sensLast = "";
  sensNear = 0;
  toastQ.length = 0;
  for (const k in evAcc) delete evAcc[k];
  jSel = nSel = null;
  jOpen = nOpen = false;
  jKey = nKey = "";
  lastTrader = null;
  payReq = null;
  cart = [];
  drawGoods();
  ["handCard", "rwBox", "joinCard", "roleBox", "mrkBox", "ordBox", "tScan", "payAsk", "payDone", "bill", "simRes", "resBox"].forEach(
    id => ($(id).hidden = true),
  );
  $("simRep").innerHTML = "";
  detSrc("");
  detSet(null);
}
function simFresh() {
  const f = S.faction,
    g = S.game,
    t = S.t,
    d = S.emiDone;
  S = Object.assign(fresh(), simKeep(), { sim: true, faction: f, game: g, t, emiDone: d || {}, bal: 3000 });
  simClean();
  log("Симулятор: новий тестовий гравець");
  save();
  draw();
}
function simStart() {
  if (S.sim || !isOrg()) return;
  flushAcc();
  try {
    localStorage.setItem(SIM_SNAP, JSON.stringify(S));
  } catch {
    return alert("Не вистачає пам'яті браузера, щоб зберегти твій стан. Симулятор не увімкнено.");
  }
  simFresh();
}
function simStop() {
  let o = null;
  try {
    o = readPlayer(JSON.parse(localStorage.getItem(SIM_SNAP))).p;
  } catch {
    o = readBak()?.p; // копія персонажа, зроблена до симулятора
  }
  S = Object.assign(fresh(), o || {}, simKeep(), { sim: false, speed: 1, place: "clear" });
  S.t = gtime();
  S.st = Object.assign(fresh().st, S.st || {});
  simClean();
  if (save() && winOwn) localStorage.removeItem(SIM_SNAP); // копію прибираємо, лише коли персонаж уже збережений
  draw();
}
// пресети зон рахуються з чинних порогів, тож перевіряють і самі пороги
function simPreset(k) {
  const T = TH(),
    o = +S.sensOff || 0,
    m = (a, b) => Math.floor((a + b) / 2) + o;
  if (k === "anomWeak") return ["A", 1, m(T.aW, T.aM)];
  if (k === "anomMid") return ["A", 1, m(T.aM, T.aN)];
  if (k === "anomNear") return ["A", 1, T.aN + o + 5];
  if (k === "radWeak") return ["R", 1, m(T.rW, T.rM)];
  if (k === "radMid") return ["R", 1, m(T.rM, T.rS)];
  if (k === "radStrong") return ["R", 1, T.rS + o + 5];
  if (k === "shelter") return ["S", 1, T.bs + o + 6];
  if (k.startsWith("base:")) return ["B", SENS_FAC.indexOf(k.slice(5)) + 1, T.bs + o + 6];
  return null;
}
const SIM_PL = PLACES.map(p => [p.k, p.n]);
const simTick = () => {
  if (simB) sensMsg([simB.t, simB.l, 1, simB.r].join("|"));
};
function simGoTo(k) {
  const p = simPreset(k);
  if (!p) {
    simB = null;
    sensSeen = 0;
    sensLast = "";
    sensNear = 0;
    detSrc("");
    detSet(null);
    sensSet("clear");
  } else {
    simB = { k, t: p[0], l: p[1], r: p[2] };
    $("simR").value = p[2];
    simTick();
    if (k === "anomNear") simTick();
  }
}
function simEmi(w) {
  const pre = EMI_PRE + EMI_WARN;
  if (w === "warn") {
    if (S.emiStart) return simSay({ e: "Викид уже оголошено. Спершу заверши його." });
    S.emiOn = EMI_ON;
    S.emiStart = S.t - (P().warn ? 0 : EMI_PRE) || 1;
    log("Оголошено викид");
    return simSay({ ok: "Попередження: викид за 5 хвилин. Дивись картку на вкладці «Профіль»." });
  }
  if (w === "on") {
    S.emiOn = S.emiOn || EMI_ON;
    const v = S.t - pre || 1;
    if (S.emiStart) emiMove(v);
    else S.emiStart = v;
    return simSay({ ok: "Викид почався, триває 10 хв. Просто неба смерть за 1 хв." });
  }
  if (w === "psi") {
    if (S.dead) return simSay({ e: "Гравець мертвий. Спершу натисни «Оживити»." });
    const h = S.hp;
    psiHit();
    return simSay({ ok: `Псі-удар: −${Math.round(h - S.hp)} % здоров'я` + (S.dead ? ". Гравець зомбований" : "") });
  }
  if (!S.emiStart) return simSay({ e: "Викиду зараз немає" });
  emiMove(S.t - pre - (S.emiOn || EMI_ON) || 1);
  step();
  simSay({ ok: S.dead ? "Викид завершено, гравець його не пережив" : "Викид завершено, гравець його пережив" });
}
function simSay(r) {
  const b = $("simRes");
  b.hidden = false;
  b.textContent = r.e || r.ok;
  b.style.borderLeftColor = r.e ? "var(--red)" : "var(--ok)";
  b.style.color = r.e ? "#ff8a76" : "var(--fg)";
}
const simUse = code => {
  const r = useCode(code);
  simSay(r);
  return r;
};
const simStory = () => STORY[S.faction];
const SIM_HP = [
  [
    "Здоров'я 100 %",
    () => {
      S.hp = 100;
    },
  ],
  [
    "Здоров'я 50 %",
    () => {
      S.hp = 50;
    },
  ],
  [
    "Здоров'я 4 %",
    () => {
      S.hp = 4;
    },
  ],
  [
    "Радіація 0 %",
    () => {
      S.rad = 0;
    },
  ],
  [
    "Радіація 50 %",
    () => {
      S.rad = 50;
    },
  ],
  [
    "Радіація 95 %",
    () => {
      S.rad = 95;
    },
  ],
  [
    "Гроші 0 ₴",
    () => {
      S.bal = 0;
    },
  ],
  [
    "Гроші +5000 ₴",
    () => {
      S.bal += 5000;
      hist(5000, "Симулятор");
    },
  ],
  ["Костюм 100 %", 100],
  ["Костюм 49 %", 49],
  ["Костюм 0 %", 0],
  [
    "Вбити",
    () => {
      S.hp = 0;
      die("Убитий у бою");
    },
  ],
  ["Оживити", null],
];
const SIM_CO = [
  ["Ліки", ["MED50", "MED75", "SCI", "ANTI", "VODKA", "ANABIO"].map(k => [KINDS[k], () => mk(k, simId())])],
  ["Костюми", Object.keys(SUITS).map(k => [SUITS[k].n, () => mk("SUIT", k + "-" + simId())])],
  [
    "Завдання фракції",
    [
      ["Взяти", () => mk("QST", simStory())],
      [
        "Наступний етап",
        () => {
          const q = simStory(),
            st = S.quests[q];
          return mk("QSTEP", `${q}.${st ? st.step : 0}`);
        },
      ],
      [
        "Нагорода від торговця",
        () => {
          const q = simStory();
          return mk("QRWD", `${QUESTS[q].to}.${MY_ID}.${q}`);
        },
      ],
    ],
  ],
  [
    "Гроші, товари, записи",
    [
      ["Переказ мені 300 ₴", () => mk("PAY", `TEST.${simId()}.300.${MY_ID}.0.Тестовий гравець`)],
      [
        "Рахунок від торговця",
        () => {
          payOpen(payRead(mk("BILL", `TEST.600.${Date.now()}.торговець Тест.Звичайна аптечка ×2`).split("|")));
        },
      ],
      [
        "Оплатили мій рахунок",
        () => {
          if (!S.bill || !S.bill.amt) return { e: "Спершу створи рахунок: «Торговець» → «Взяти оплату»" };
          const c = mk("PAY", `TEST.${simId()}.${S.bill.amt}.${MY_ID}.${S.bill.n}.Тестовий гравець`);
          if (!S.bill.paid) $("bill").hidden = false;
          return c;
        },
      ],
      [
        "Ремонт костюма",
        () =>
          S.suit
            ? mk("RPR", `T1.${MY_ID}.${S.suit.k}.${repairCost(S.suit.k, Math.floor(S.suit.dur), P().repDisc)}.${simId()}`)
            : { e: "Немає костюма" },
      ],
      [
        "Новий запис",
        () => {
          const id = Object.keys(NOTES).find(x => !S.notes[x]);
          return id ? mk("NOTE", id) : { e: "Усі записи вже знайдено" };
        },
      ],
    ],
  ],
  [
    "Екрани інших ролей",
    [
      [
        "Торговцю показали завдання",
        () => {
          const q = simStory(),
            st = S.quests[q];
          if (!st || st.done || st.step !== QUESTS[q].steps.length - 1) return { e: "Спершу візьми завдання й дійди до останнього етапу" };
          tab("trade");
          traderScan(mk("HAND", `${MY_ID}.${q}.${csName()}`));
        },
      ],
      [
        "Торговцю показали костюм",
        () => {
          if (!S.suit) return { e: "Немає костюма" };
          tab("trade");
          traderScan(reprCode());
        },
      ],
      [
        "Лідеру показали ID",
        () => {
          if (!S.leader) return { e: "Спершу натисни «Лідер» нижче (не для Вільних)" };
          tab("lead");
          leaderScan(mk("ID", "TEST.Новачок"));
        },
      ],
    ],
  ],
];
const sBtn = (n, a) => `<button class="btn" ${a}>${n}</button>`;
$("simPl").innerHTML = SIM_PL.map(([k, n]) => sBtn(n, `data-sp="${k}"`)).join("");
$("simSp").innerHTML = [1, 10, 60].map(x => sBtn("×" + x, `data-sx="${x}"`)).join("");
$("simSk").innerHTML = [
  [60, "+1 хв"],
  [600, "+10 хв"],
  [3600, "+1 год"],
]
  .map(([x, n]) => sBtn(n, `data-sk="${x}"`))
  .join("");
$("simEm").innerHTML = [
  ["warn", "Оголосити (за 5 хв)"],
  ["on", "Почати зараз"],
  ["end", "Завершити"],
  ["psi", "Удар контролера"],
]
  .map(([k, n]) => sBtn(n, `data-se="${k}"`))
  .join("");
$("simHp").innerHTML = SIM_HP.map(([n], i) => sBtn(n, `data-sh="${i}"`)).join("");
$("simCo").innerHTML = SIM_CO.map(
  ([g, l], i) =>
    `<div class="note" style="margin:8px 0 4px">${g}</div><div class="sg3">${l.map(([n], j) => sBtn(n, `data-sc="${i}.${j}"`)).join("")}</div>`,
).join("");
$("simFac").innerHTML = FACS.map(x => `<option>${x}</option>`).join("");
$("simRo").innerHTML = sBtn("Лідер", 'data-sr="leader"') + sBtn("Торговець", 'data-sr="trader"') + sBtn("Лідер МСОП", 'data-sr="msop"');
$("simGo").onclick = () => {
  unlock();
  simStart();
};
$("simNew").onclick = () => {
  simFresh();
  simSay({ ok: "Новий тестовий гравець: здоров'я 100 %, 3000 ₴" });
};
$("simEnd").onclick = () => {
  simStop();
};
$("dSim").onclick = () => tab("sim");
$("simR").oninput = () => {
  if (!simB) return;
  simB.r = +$("simR").value;
  simB.k = "";
  simTick();
  draw();
};
$("simFac").onchange = () => {
  S.faction = $("simFac").value;
  S.leader = "";
  S.deputy = "";
  save();
  draw();
};
$("simBox").addEventListener("click", e => {
  const b = e.target.closest("button");
  if (!b || !S.sim) return;
  const d = b.dataset;
  unlock();
  if (d.sp) simGoTo(d.sp);
  else if (d.sx) S.speed = +d.sx;
  else if (d.sk) {
    simTick();
    for (let i = 0; i < +d.sk; i++) step();
    simSay({ ok: S.dead ? "Минуло " + b.textContent.slice(1) + ". Гравець мертвий: " + S.why : "Минуло " + b.textContent.slice(1) });
  } else if (d.se) simEmi(d.se);
  else if (d.sh) {
    const [n, f] = SIM_HP[+d.sh];
    if (f === null) {
      if (!S.dead) return simSay({ e: "Гравець живий" });
      S.dead = S.zombie = false;
      S.hp = 100;
      S.rad = 0;
      S.revive = S.reviveStart = 0;
      simSay({ ok: "Гравець знову живий" });
    } else if (S.dead) return simSay({ e: "Гравець мертвий. Спершу натисни «Оживити»." });
    else if (typeof f === "number") {
      if (!S.suit) return simSay({ e: "Немає костюма. Вдягни його в розділі «Коди»." });
      S.suit.dur = f;
      simSay({ ok: n });
    } else {
      f();
      simSay({ ok: n });
    }
  } else if (d.sc) {
    const [i, j] = d.sc.split("."),
      c = SIM_CO[+i][1][+j][1]();
    if (typeof c === "string") simUse(c);
    else if (c && c.e) simSay(c);
  } else if (d.sr === "leader") {
    if (S.faction === "Вільні") return simSay({ e: "У Вільних немає лідера. Обери іншу фракцію." });
    S.leader = S.leader ? "" : S.faction;
    if (S.leader) ksInit(S.leader, (S.ksCfg || {})[S.leader] || 5000);
  } else if (d.sr === "msop") {
    if (S.leader === "МСОП") S.leader = "";
    else {
      S.faction = S.leader = "МСОП";
      S.deputy = "";
      ksInit("МСОП", (S.ksCfg || {}).МСОП || 5000);
    }
  } else if (d.sr === "trader") S.trader = !S.trader;
  else return;
  save();
  draw();
});
function simDraw() {
  if (cur !== "sim") return;
  $("simOff").hidden = !!S.sim;
  $("simBox").hidden = !S.sim;
  if (!S.sim) return;
  const e = emiPhase(),
    c = (n, v) => `<div><span>${n}</span><b>${v}</b></div>`;
  $("simSt").innerHTML =
    c("Здоров'я", S.dead ? "мертвий" : Math.round(S.hp) + " %") +
    c("Радіація", Math.round(S.rad) + " %") +
    c("Гроші", S.bal + " ₴") +
    c("Зона", (PLACES.find(x => x.k === S.place) || {}).n) +
    c("Викид", !e ? "немає" : e.w !== undefined ? "через " + mmss(e.w) : "ще " + mmss(e.on)) +
    c("Костюм", S.suit ? Math.floor(S.suit.dur) + " %" : "немає");
  const act = simB ? simB.k : "clear";
  document.querySelectorAll("[data-sp]").forEach(b => b.classList.toggle("on", b.dataset.sp === act));
  document.querySelectorAll("[data-sx]").forEach(b => b.classList.toggle("on", +b.dataset.sx === S.speed));
  $("simSig").hidden = !simB;
  if (simB) $("simSigT").textContent = `Сигнал маяка ${simB.r} дБм. Посунь, щоб підійти ближче чи відійти.`;
  $("simFac").value = S.faction;
  $("simRo").children[0].classList.toggle("on", !!S.leader);
  $("simRo").children[1].classList.toggle("on", !!S.trader);
  $("simRo").children[2].classList.toggle("on", S.leader === "МСОП");
  $("simRo").children[0].classList.toggle("on", !!S.leader && S.leader !== "МСОП");
}

// ===== src/js/screens/self-test.js
// ---------- автоперевірка: кожна функція на чистому гравцеві, очікуване проти отриманого ----------
async function simRun() {
  const bak = JSON.stringify(S),
    b0 = simB,
    l0 = sensLast,
    j0 = jSel,
    n0 = nSel,
    prof = S.prof,
    th = (S.cfg && S.cfg.th) || {},
    off = S.sensOff,
    out = [];
  simQuiet = true;
  const init = () => {
    S = Object.assign(fresh(), { sim: true, prof, sensOff: off, faction: "Вільні", t: 50000, cfg: { th, emis: [] } });
    sensLast = "";
    sensNear = 0;
    for (const k in evAcc) delete evAcc[k];
  };
  const run = n => {
      for (let i = 0; i < n; i++) step();
    },
    eq = (what, got, want, d = 0.2) => {
      if (Math.abs(got - want) > d) throw what + ": є " + Math.round(got * 10) / 10 + ", має бути " + want;
    },
    yes = (c, m) => {
      if (!c) throw m;
    };
  const ok = c => {
      const r = useCode(c);
      if (r.e) throw r.e;
      return r;
    },
    no = (c, m) => {
      const r = useCode(c);
      if (!r.e) throw m;
    };
  const T = async (n, f) => {
    init();
    try {
      await f();
      out.push([n, 1]);
    } catch (e) {
      out.push([n, 0, String((e && e.message) || e)]);
    }
  };
  try {
    await T("Аптечки: звичайна, армійська, наукова", () => {
      S.hp = 20;
      ok(mk("MED50", simId()));
      eq("Звичайна", S.hp, 50);
      S.hp = 20;
      ok(mk("MED75", simId()));
      eq("Армійська", S.hp, 80);
      S.hp = 20;
      S.rad = 60;
      ok(mk("SCI", simId()));
      eq("Здоров'я", S.hp, 100);
      eq("Радіація", S.rad, 0);
    });
    await T("Антирад знімає всю радіацію", () => {
      S.rad = 80;
      ok(mk("ANTI", simId()));
      eq("Радіація", S.rad, 0);
    });
    await T("Горілка: −5 % за хвилину, разом до 60 хв", () => {
      S.rad = 40;
      ok(mk("VODKA", simId()));
      eq("Тривалість, хв", (S.vodkaUntil - S.t) / 60, 10);
      run(60);
      eq("Радіація", S.rad, 35);
      for (let i = 0; i < 8; i++) ok(mk("VODKA", simId()));
      eq("Разом, хв", (S.vodkaUntil - S.t) / 60, 60);
    });
    await T("Повторний і підроблений код відхиляються", () => {
      const c = mk("MED50", simId());
      ok(c);
      no(c, "Код спрацював двічі");
      no(mk("MED50", simId()).slice(0, -1) + "#", "Прийнято код із чужим підписом");
    });
    await T("Пороги датчика дають правильні зони", () => {
      for (const [k, n] of SIM_PL) {
        const p = simPreset(k);
        if (!p) continue;
        const z = sensPlace([p[0], p[1], 1, p[2]].map(String));
        yes(z === k, `«${n}» при ${p[2]} дБм визначено як «${(PLACES.find(x => x.k === z) || {}).n}». Перевір пороги у вкладці «Службове»`);
      }
    });
    await T("Аномалії: −30 %, −70 % за хвилину, впритул смерть", () => {
      S.place = "anomWeak";
      run(60);
      eq("Слабка", S.hp, 70);
      S.hp = 100;
      S.place = "anomMid";
      run(60);
      eq("Середня", S.hp, 30);
      S.place = "anomNear";
      run(1);
      yes(S.dead, "Впритул гравець не загинув");
    });
    await T("Радіація: слабка +30 %, середня +50 %, центр +80 %", () => {
      for (const [k, n, w] of [
        ["radWeak", "Слабка", 30],
        ["radMid", "Середня", 50],
        ["radStrong", "Центр", 80],
      ]) {
        S.hp = 100;
        S.rad = 0;
        S.place = k;
        run(60);
        eq(n, S.rad, w);
      }
    });
    await T("Радіація шкодить з 20 % і дужче з кожним десятком", () => {
      S.rad = 19;
      run(60);
      eq("При 19 %", S.hp, 100);
      for (let i = 0; i < 8; i++) {
        S.hp = 100;
        S.rad = 25 + i * 10;
        run(60);
        eq(`При ${25 + i * 10} %`, S.hp, 100 - RAD_HURT[i]);
      }
      S.hp = 100;
      S.rad = 99.9;
      S.place = "radStrong";
      run(2);
      yes(S.dead, "Гравець живий при 100 %");
    });
    await T("Своя база лікує, чужа ні", () => {
      S.hp = 50;
      S.place = "base:Вільні";
      run(180);
      eq("Своя", S.hp, 80);
      S.hp = 50;
      S.place = "base:Бандити";
      run(180);
      eq("Чужа", S.hp, 50);
    });
    await T("Викид: попередження за 5 хв за розкладом", () => {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      S.game = { st: "run", seq: 0, id: "auto", a: Math.floor(d / 1000), p: 0, q: 0 };
      S.cfg.emis = [{ c: 720, on: 600 }];
      S.t = 43200 - 302;
      run(1);
      yes(!emiPhase(), "Попередження прийшло зарано");
      run(2);
      const e = emiPhase();
      yes(e && e.w !== undefined, "Попередження не з'явилось");
      eq("До викиду, с", e.w, 300, 1);
      run(301);
      yes(emiPhase() && emiPhase().on, "Викид не почався вчасно");
    });
    const emi = () => {
      S.emiOn = 600;
      S.emiStart = S.t - 330;
    };
    await T("Викид просто неба вбиває за 1 хвилину", () => {
      emi();
      run(58);
      yes(!S.dead, "Загинув раніше");
      run(4);
      yes(S.dead && S.zombie, "Не загинув за хвилину");
    });
    await T("Укриття й база рятують, відмітка діє до кінця", () => {
      S.place = "shelter";
      emi();
      run(5);
      S.place = "clear";
      run(400);
      eq("Радіація", S.rad, 0);
      yes(!S.dead, "Гравець загинув");
      run(200);
      yes(!S.emiStart && S.st.emiSurv === 1, "Викид не зарахувався як пережитий");
    });
    await T("Контролер: −30 % за удар, псі-захист костюма, зомбований", () => {
      psiHit();
      eq("Без костюма", S.hp, 70);
      S.suit = { k: "SCI", dur: 100 };
      psiHit();
      eq("Науковий", S.hp, 55);
      S.suit = null;
      psiHit();
      psiHit();
      yes(S.dead && S.zombie, "Не став зомбованим");
      run(5);
      no(mk("SCI", simId()), "Зомбованого підняла аптечка");
      eq("Загибелі під викидом", S.st.emiDeaths || 0, 0);
    });
    await T("Анабіотик рятує від викиду", () => {
      no(mk("ANABIO", simId()), "Подіяв без викиду");
      emi();
      ok(mk("ANABIO", simId()));
      run(300);
      yes(!S.dead && S.rad < 1, "Анабіотик не захистив");
    });
    await T("Реанімація армійською й науковою аптечкою за 1:30", () => {
      S.hp = 0;
      die("Убитий у бою");
      run(30);
      no(mk("MED50", simId()), "Підняла звичайна аптечка");
      ok(mk("MED75", simId()));
      yes(!S.dead, "Не підняло");
      eq("Армійська", S.hp, 15);
      S.hp = 0;
      S.rad = 40;
      die("Убитий у бою");
      run(30);
      ok(mk("SCI", simId()));
      yes(!S.dead, "Наукова не підняла");
      eq("Наукова", S.hp, 30);
      eq("Радіація", S.rad, 0);
      S.hp = 0;
      die("Убитий у бою");
      run(91);
      no(mk("MED75", simId()), "Підняло після 1:30");
    });
    await T("Відродження на своїй базі за 15 хв", () => {
      S.hp = 0;
      die("Убитий у бою");
      run(95);
      S.place = "base:Бандити";
      run(60);
      yes(!S.reviveStart, "Відлік почався на чужій базі");
      S.place = "base:Вільні";
      run(1);
      S.place = "clear";
      run(890);
      yes(S.dead, "Ожив зарано");
      run(15);
      yes(!S.dead && S.hp === 100 && S.rad === 0, "Не відродився");
    });
    await T("Костюм захищає, зношується, псується від смерті", () => {
      ok(mk("SUIT", "EXO-" + simId()));
      S.place = "anomWeak";
      run(60);
      eq("Здоров'я", S.hp, 82);
      yes(S.suit.dur < 100, "Немає зносу");
      S.suit.dur = 100;
      S.place = "clear";
      S.hp = 0;
      die("Убитий у бою");
      eq("Міцність", S.suit.dur, 85);
    });
    await T("Рахунок торговця: оплата, повтор, нестача грошей", () => {
      S.bal = 1000;
      const c = mk("BILL", "TEST.600.77.торговець Тест.Аптечка ×2").split("|"),
        r = payRead(c);
      if (r.e) throw r.e;
      yes(!payErr(r.amt), payErr(r.amt));
      const o = payMake(r, r.amt);
      eq("Після оплати", S.bal, 400, 0);
      yes(payRead(c).e, "Той самий рахунок можна сплатити двічі");
      yes(payErr(600), "Дозволено платити без грошей");
      yes(useCode(o.code).e, "Платник зарахував власну оплату");
      S.trader = true;
      S.bill = { n: 5, amt: 600, what: "Аптечка", paid: 0 };
      const pc = mk("PAY", `TEST.9.600.${MY_ID}.5.Тест`);
      ok(pc);
      eq("Каса торговця", S.bal, 1000, 0);
      eq("Прийнято сьогодні", S.till.sum, 600, 0);
      no(pc, "Оплату зараховано двічі");
    });
    await T("Друковані картки: підпис організатора", async () => {
      const c = (await prnSign("MED50", "T1-0001")).split("|");
      yes((await prnOpen(c)) === true, "Справжня картка не пройшла");
      const f = c.slice();
      f[2] = "T1-0002";
      yes((await prnOpen(f)) === false, "Прийнято підробку");
      yes((await prnOpen(mk("MED50", "T1-0001").split("|"))) === null, "Прийнято код без підпису");
    });
    await T("Постійна картка торговця діє багато разів", () => {
      const k = "MED50T0-PERM";
      for (let i = 0; i < 3; i++) {
        delete permAt[k];
        S.hp = 20;
        const r = prnUse("MED50", "T0-PERM");
        if (r.e) throw r.e;
        eq("Раз " + (i + 1), S.hp, 50);
      }
      yes(prnUse("MED50", "T0-PERM").e, "Немає паузи від подвійного сканування");
      delete permAt[k];
    });
    await T("Ремонт костюма", () => {
      S.bal = 5000;
      S.suit = { k: "JACK", dur: 50 };
      const c = repairCost("JACK", 50);
      ok(mk("RPR", `T1.${MY_ID}.JACK.${c}.${simId()}`));
      eq("Після ремонту", S.bal, 5000 - c, 0);
      eq("Міцність", S.suit.dur, 100);
    });
    await T("Переказ: свій зараховано, чужий відхилено", () => {
      ok(mk("PAY", `TEST.${simId()}.300.${MY_ID}`));
      eq("Баланс", S.bal, 300, 0);
      no(mk("PAY", `TEST.${simId()}.300.ZZZZZ`), "Прийнято чужий переказ");
    });
    await T("Мітки гравця → лідеру", () => {
      S.faction = "Воля";
      S.leader = "Воля";
      S.marks = [];
      const c = f => mk("MRK", `ABCDE~${FACS.indexOf(f)}~Кіт~1,300,400,Міни;2,500,900,`);
      ok(c("Воля"));
      eq("Міток", S.marks.length, 2, 0);
      ok(c("Воля"));
      eq("Повтор не дублює", S.marks.length, 2, 0);
      no(c("Долг"), "Чужа фракція");
      S.leader = "";
      no(c("Воля"), "Не лідер");
    });
    await T("Спільний список фракції: перемагає новіша зміна", () => {
      S.faction = S.leader = FACS[5];
      S.squadF = "";
      squad();
      sqMerge([
        ["AAAAA", "Кіт", "12:00", 0, 100],
        ["BBBBB", "Лис", "12:05", 1, 100],
      ]);
      eq("Людей", sqIn().length, 2, 0);
      sqMerge([["AAAAA", "Кіт", "12:00", 2, 200]]);
      eq("Після виключення", sqIn().length, 1, 0);
      yes(!sqMerge([["AAAAA", "Кіт", "12:00", 0, 150]]), "Старіша зміна перемогла");
      eq("Виключений лишився виключеним", sqIn().length, 1, 0);
    });
    await T("Завдання: етапи й нагорода", () => {
      const q = STORY["Вільні"],
        Q = QUESTS[q];
      ok(mk("QST", q));
      no(mk("QRWD", `${Q.to}.${MY_ID}.${q}`), "Нагорода до завершення");
      for (let i = 0; i < Q.steps.length - 1; i++) ok(mk("QSTEP", `${q}.${i}`));
      ok(mk("QRWD", `${Q.to}.${MY_ID}.${q}`));
      eq("Нагорода", S.bal, Q.reward, 0);
      yes(S.quests[q].done, "Не завершено");
    });
    await T("Записи потрапляють в Архів", () => {
      const id = Object.keys(NOTES)[0];
      ok(mk("NOTE", id));
      yes(S.notes[id], "Запису немає");
    });
    await T("Вступ у фракцію лише за своїм кодом", () => {
      no(mk("JOIN", `4.ZZZZZ.${simId()}`), "Прийнято чужий код");
      ok(mk("JOIN", `4.${MY_ID}.${simId()}`));
      yes(S.faction === FACS[4], "Фракція не змінилась");
      yes(S.quests[STORY[FACS[4]]], "Не видано сюжетне завдання");
    });
    await T("Заступник, завдання лідера, виключення з фракції", () => {
      S.faction = FACS[5];
      S.leader = "";
      no(mk("DEP", `ZZZZZ~5~${simId()}~1`), "Прийнято чужий код");
      ok(mk("DEP", `${MY_ID}~5~${simId()}~1`));
      yes(cmdFac() === FACS[5], "Не став заступником");
      const n = noteN(),
        o = simId();
      ok(mk("ORD", `ABCDE~5~Лідер~${o}~12:00~Збір, квадрат Ж12`));
      yes(taskAct().includes("ORD-" + o), "Немає в «Завданнях»");
      eq("Завдання не рахується як знахідка", noteN(), n, 0);
      const o2 = simId();
      ok(mk("ORD", `ABCDE~5~Лідер~${o2}~12:00@300,400~Зайняти точку`));
      yes(
        (S.marks || []).some(m => m.ord === "ORD-" + o2 && m.x === 300 && m.y === 400),
        "Немає мітки завдання на мапі",
      );
      no(mk("ORD", `ABCDE~4~Лідер~${simId()}~12:00~Чужий`), "Прийнято завдання іншої фракції");
      ok(mk("KICK", `${MY_ID}~5~${simId()}`));
      yes(S.faction === "Вільні" && !cmdFac(), "Не виключено");
    });
    await T("Досягнення відкривається й дає бонус", () => {
      S.st.alive = 7200;
      checkAch();
      yes(S.ach.first, "Не відкрилось");
      eq("Лікування на базі", P().heal, 1.05, 0.001);
    });
    await T("Очки рейтингу", () => {
      S.st.aliveTotal = 3600;
      S.st.emiSurv = 1;
      S.deaths = 1;
      eq("Очки", myPts().total, PTS.hour + PTS.emission + PTS.death, 0);
    });
    await T("Команди організатора: підпис, одноразовість, адресат", async () => {
      const c = await cmdOpen(await cmdMake({ t: "H", w: "heal", i: MY_ID, n: "sim1" }));
      yes(c, "Підпис не пройшов");
      S.hp = 5;
      yes(!useCmd(c).e && S.hp === 100, "Не вилікувало");
      yes(useCmd(c).e, "Спрацювала двічі");
      yes(useCmd({ t: "H", w: "heal", i: "ZZZZZ", n: "sim2" }).e, "Прийнято чужу команду");
      const raw = (await cmdMake({ t: "H", w: "heal", i: MY_ID, n: "sim3" })).split("|");
      raw[2] = B64.e(new TextEncoder().encode('{"t":"H"}'));
      yes(!(await cmdOpen(raw.join("|"))), "Прийнято підробку");
    });
    await T("QR: намалювати й прочитати", () => {
      const tx = mk("MED50", simId()),
        q = qrcode(0, "M");
      q.addData(tx);
      q.make();
      const n = q.getModuleCount(),
        k = 4,
        w = (n + 8) * k,
        d = new Uint8ClampedArray(w * w * 4).fill(255);
      for (let y = 0; y < n * k; y++)
        for (let x = 0; x < n * k; x++)
          if (q.isDark((y / k) | 0, (x / k) | 0)) {
            const i = ((y + 4 * k) * w + x + 4 * k) * 4;
            d[i] = d[i + 1] = d[i + 2] = 0;
          }
      const r = jsQR(d, w, w);
      yes(r && r.data === tx, "Код не прочитався");
    });
  } finally {
    S = JSON.parse(bak);
    simB = b0;
    sensLast = l0;
    jSel = j0;
    nSel = n0;
    for (const k in evAcc) delete evAcc[k];
    toastQ.length = 0;
    simQuiet = false;
  }
  // цей телефон: не помилки гри, а чого бракує саме тут
  const W = (n, c, m) => out.push([n, c ? 1 : 2, c ? "" : m]);
  W("Телефон: Bluetooth", !!navigator.bluetooth, "Браузер не підтримує. Потрібен Chrome на Android або Bluefy на iPhone.");
  W(
    "Телефон: датчик сам перепідключається",
    !!(navigator.bluetooth && navigator.bluetooth.getDevices),
    "Браузер не вміє. Після оновлення сторінки датчик треба підключати вручну.",
  );
  W("Телефон: доступ до камери", !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia), "Камера недоступна в цьому браузері.");
  W("Телефон: матеріали гри завантажено", packLoaded, "Завантаж їх у вкладці «Архів».");
  W(
    "Телефон: працюватиме без інтернету",
    !!(navigator.serviceWorker && navigator.serviceWorker.controller),
    "Копію ще не збережено. Онови сторінку з інтернетом.",
  );
  let net = false;
  try {
    const r = await (await fetch(TABLE_URL)).json();
    net = r.ok && r.keySet;
  } catch {}
  W("Інтернет: зв'язок із Google-таблицею", net, "Немає зв'язку або в таблиці не задано ключ гри.");
  return out;
}
$("simTest").onclick = async () => {
  const b = $("simTest");
  b.disabled = true;
  b.textContent = "Перевіряю…";
  await new Promise(r => setTimeout(r, 30));
  let o = [];
  try {
    o = await simRun();
  } catch (e) {
    o = [["Автоперевірка перервалась", 0, String((e && e.message) || e)]];
  }
  b.disabled = false;
  b.textContent = "Перевірити всі функції";
  draw();
  const bad = o.filter(x => x[1] === 0).length,
    wr = o.filter(x => x[1] === 2).length,
    good = o.length - bad - wr;
  $("simRep").innerHTML =
    `<div class="card" style="border-left-color:${bad ? "var(--red)" : "var(--ok)"}">Працює: ${good} · помилок: ${bad} · зауважень: ${wr}</div>` +
    [0, 2, 1]
      .flatMap(k => o.filter(x => x[1] === k))
      .map(
        ([n, k, m]) =>
          `<div class="srow ${k === 0 ? "bad" : k === 2 ? "warn" : ""}"><i>${k === 1 ? "✓" : k === 2 ? "!" : "×"}</i><span>${esc(n)}</span>${m ? `<small>${esc(m)}</small>` : ""}</div>`,
      )
      .join("");
};

// ===== src/js/screens/achievements.js
// ---------- вкладка досягнень ----------
// три сторінки: перелік, діючі бонуси, підсумок гри з QR для організатора
let acPg = "list",
  acF = "all",
  acKey = "",
  acPKey = "";
const acOpen = new Set(),
  acNew = new Set(),
  ACT = ["list", "perk", "sum"];
const ACI = {
  Виживання: "M12 20s-7-4.500-7-10a4 4 0 0 1 7-2.500A4 4 0 0 1 19 10c0 5.500-7 10-7 10z",
  Аномалії: "M13 3L6 13h5l-1 8 7-11h-5z",
  Радіація:
    "M12 12m-2 0a2 2 0 1 0 4 0a2 2 0 1 0-4 0M9 7L6.500 3A10 10 0 0 0 2 11h5M15 7l2.500-4A10 10 0 0 1 22 11h-5M9.500 16.500L7 21a10 10 0 0 0 10 0l-2.500-4.500",
  Викиди: "M12 3v6M8 6l4 4 4-4M4 20a8 8 0 0 1 16 0M2 20h20",
  "Медицина й горілка": "M9 4h6v5h5v6h-5v5H9v-5H4V9h5z",
  Гроші: "M12 12m-9 0a9 9 0 1 0 18 0a9 9 0 1 0-18 0M10 7v10M10 12l5-5M11.500 10.500L15 17",
  Знахідки: "M6 3h9l4 4v14H6zM9 11h7M9 15h7",
  Спорядження: "M8 3L3 7l2 4 2-1v11h10V10l2 1 2-4-5-4a4 4 0 0 1-8 0z",
  "Смерть і повернення": "M4 12a8 8 0 1 0 3-6.200M4 4v5h5",
  Профіль: "M12 8m-4 0a4 4 0 1 0 8 0a4 4 0 1 0-8 0M4 21a8 8 0 0 1 16 0",
  Приховані: "M6 11h12v10H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3",
};
const acIc = g => `<span class="aic"><svg viewBox="0 0 24 24"><path d="${ACI[g] || ACI["Знахідки"]}"/></svg></span>`,
  acPc = a => {
    if (!a.pr) return 0;
    const [c, m] = a.pr();
    return Math.max(0, Math.min(1, c / m));
  };
const acProg = a => {
  const [c, m, u] = a.pr(),
    v = Math.max(0, Math.min(c, m));
  return u === "кроки" ? `крок ${v} з ${m}` : `${v} з ${m}${u ? " " + u : ""}`;
};
const acNone = a => /^Без бонусу/.test(a.p);
function acCard(a) {
  const on = S.ach[a.id],
    hid = a.hid && !on,
    off = !on && a.no && a.no();
  return `<div class="ac ${on ? "on" : off ? "off" : ""}">${on ? '<span class="aic"><svg viewBox="0 0 24 24"><path d="M5 12.500l4.500 4.500L19 7.500"/></svg></span>' : acIc(a.g)}<div class="b"><div class="h"><b>${hid ? "Прихований секрет" : a.n}</b>${on ? `<em>${acNew.has(a.id) ? '<span class="nw">НОВЕ</span> ' : ""}о ${esc(String(on))}</em>` : !hid && !off && a.pr ? `<em>${acProg(a)}</em>` : ""}</div><p>${hid ? "Умову побачиш, коли виконаєш її" : a.c}</p>${off ? '<div class="bo no">У цій грі вже не вийде</div>' : `${!on && !hid && a.pr ? `<div class="acbar"><i style="width:${Math.round(acPc(a) * 100)}%"></i></div>` : ""}${hid ? "" : acNone(a) ? '<div class="bo no">Без бонусу, але з очками в рейтингу</div>' : `<div class="bo">Бонус: ${a.p[0].toLowerCase() + a.p.slice(1)}</div>`}`}</div></div>`;
}
function acTab(t, dir) {
  acPg = t;
  ACT.forEach(x => {
    const p = $("ac-" + x);
    p.hidden = x !== t;
    p.classList.remove("trL", "trR");
    if (x === t && dir) p.classList.add(dir > 0 ? "trL" : "trR");
  });
  document.querySelectorAll("[data-at]").forEach(b => b.classList.toggle("on", b.dataset.at === t));
  $("v-ach").scrollTop = 0;
}
// при відкритті: що з'явилось відтоді, як гравець заходив сюди востаннє
function acEnter() {
  acNew.clear();
  const seen = S.achSeen || [];
  for (const id in S.ach) if (!seen.includes(id)) acNew.add(id);
  S.achSeen = Object.keys(S.ach);
  save();
  acTab("list");
  acKey = "";
  drawAch();
}
$("acTabs").onclick = e => {
  const b = e.target.closest("[data-at]");
  if (b) acTab(b.dataset.at);
};
$("acF").onclick = e => {
  const b = e.target.closest("[data-af]");
  if (!b) return;
  acF = b.dataset.af;
  document.querySelectorAll("[data-af]").forEach(x => x.classList.toggle("on", x === b));
  drawAch();
};
$("achList").onclick = e => {
  const b = e.target.closest("[data-ag]");
  if (!b) return;
  const g = b.dataset.ag;
  acOpen.has(g) ? acOpen.delete(g) : acOpen.add(g);
  drawAch();
};
function drawAch() {
  const got = ACH.filter(a => S.ach[a.id]),
    lock = ACH.filter(a => !S.ach[a.id]),
    can = lock.filter(a => !(a.no && a.no()));
  txt("nGot", got.length);
  txt("nLock", lock.length);
  txt("acN", got.length);
  txt("acOf", " з " + ACH.length);
  $("acBar").style.width = (got.length / ACH.length) * 100 + "%";
  txt(
    "acPts",
    `Кожне досягнення дає +${PTS.ach} очок у рейтингу` + (got.length ? `. У тебе вже ${(got.length * PTS.ach).toLocaleString("uk")}` : ""),
  );
  let h = "";
  if (acF === "got")
    h =
      [...got]
        .sort((a, b) => acNew.has(b.id) - acNew.has(a.id))
        .map(acCard)
        .join("") ||
      '<div class="note" style="margin-top:14px;text-align:center">Поки що жодного. Заглянь в «Усі»: там видно, що вже близько.</div>';
  else if (acF === "lock")
    h =
      [...lock]
        .sort((a, b) => !!(a.no && a.no()) - !!(b.no && b.no()) || !!a.hid - !!b.hid || acPc(b) - acPc(a))
        .map(acCard)
        .join("") || '<div class="note" style="margin-top:14px;text-align:center">Усі досягнення отримано!</div>';
  else {
    const nw = got.filter(a => acNew.has(a.id)),
      near = can
        .filter(a => !a.hid && acPc(a) > 0)
        .sort((a, b) => acPc(b) - acPc(a))
        .slice(0, 3),
      first = near.length ? near : can.filter(a => ["first", "legend", "coin"].includes(a.id));
    if (nw.length) h += '<div class="grp">Щойно отримано</div>' + nw.map(acCard).join("");
    if (first.length) h += `<div class="grp">${near.length ? "Найближчі до тебе" : "З чого почати"}</div>` + first.map(acCard).join("");
    h += '<div class="grp">Усі за темами</div>';
    for (const g of [...new Set(ACH.map(a => a.g))]) {
      const L = ACH.filter(a => a.g === g),
        n = L.filter(a => S.ach[a.id]).length,
        op = acOpen.has(g);
      h += `<button type="button" class="ag ${op ? "op" : ""} ${n === L.length ? "full" : ""}" data-ag="${g}" aria-expanded="${op}">${acIc(g)}<span class="t"><b>${g}</b><span class="acbar" style="display:block"><i style="width:${(n / L.length) * 100}%"></i></span></span><em>${n} з ${L.length}</em></button>${op ? L.map(acCard).join("") : ""}`;
    }
  }
  if (h !== acKey) {
    acKey = h;
    put("achList", h);
  }
  const pk = P(),
    R = [
      ["Урон від аномалій", `−${pk.anom} %`, pk.anom, "dance walker"],
      ["Урон від усього іншого", `−${pk.dmg} %`, pk.dmg, "wolf unkill"],
      ["Радіація набирається повільніше", `−${pk.rad} %`, pk.rad, "liq sci"],
      ["Радіація шкодить лише", `з ${pk.thr} %`, pk.thr > 20, "glow"],
      ["Доза від викиду", `−${pk.emi} %`, pk.emi, "made chem"],
      ["Попередження про викид", "на 30 с раніше", pk.warn, "vet"],
      ["Аптечки лікують краще", `+${pk.med} %`, pk.med, "hair medic"],
      ["Горілка", `${Math.round(5 * pk.vodka * 10) / 10} %/хв, ${pk.vodkaDur / 60} хв`, pk.vodka > 1 || pk.vodkaDur > 600, "tan cure bar"],
      ["Лікування на базі", `+${Math.round((pk.heal - 1) * 100)} %`, pk.heal > 1, "first loyal rich50"],
      ["Час відродження", mmss(pk.revive), pk.revive < REVIVE_SEC, "darwin phoenix legend"],
      ["Костюм зношується повільніше", `−${pk.wear} %`, pk.wear, "fash skin"],
      ["Ремонт костюма дешевший", `−${pk.repDisc} %`, pk.repDisc, "arch listen fix"],
      ["Час на реанімацію", mmss(pk.reanim), pk.reanim > 90, "breath"],
    ];
  const nm = (ids, f) =>
      ids
        .split(" ")
        .map(i => ACH.find(a => a.id === i))
        .filter(a => a && f(a))
        .map(a => `«${a.n}»`)
        .join(", "),
    up = R.filter(r => r[2]),
    dn = R.filter(r => !r[2]);
  const q =
    '<div class="grp" style="margin-top:0">Діють зараз</div>' +
    (up
      .map(
        ([n, v, , i]) =>
          `<div class="apk up"><div><b>${n}</b><small>За: ${nm(i, a => S.ach[a.id]) || "наукову аптечку, тимчасово"}</small></div><em>${v}</em></div>`,
      )
      .join("") || '<div class="note">Поки що жодного бонусу. Нижче видно, за що їх дають.</div>') +
    (dn.length
      ? '<div class="grp">Можна отримати</div>' +
        dn.map(([n, , , i]) => `<div class="apk"><div><b>${n}</b><small>Дає: ${nm(i, () => true)}</small></div></div>`).join("")
      : "");
  if (q !== acPKey) {
    acPKey = q;
    put("perks", q);
  }
}

// ===== src/js/screens/tactical.js
// ---------- зручне керування: сповіщення, модулі, переворот блока, тактичний режим, звуки кнопок ----------
function mapOn() {
  return cur === "map" || (cur === "state" && !!S.tac);
}
// мапа одна: у тактичному режимі вона переїжджає в Профіль, на вкладці «Мапа» повертається назад
function tacPlace() {
  const w = document.querySelector(".mapwrap"),
    home = $("v-map"),
    box = $("tacMap"),
    on = cur === "state" && !!S.tac;
  $("v-state").classList.toggle("tac", !!S.tac);
  $("tacBtn").classList.toggle("on", !!S.tac);
  $("tacBtn").setAttribute("aria-label", S.tac ? "Звичайний екран" : "Тактичний режим");
  if (on && w.parentElement !== box) box.append(w);
  if (!on && w.parentElement !== home) home.prepend(w);
  if (cur === "more" || cur === "set") stSync();
}
function tacSet(v) {
  S.tac = v ? 1 : 0;
  save();
  tab("state");
}
$("tacBtn").onclick = () => tacSet(!S.tac);

// ===== src/js/screens/notices.js
// ---- сповіщення ----
// власні дії гравця не дублюються: їхній результат він щойно бачив у вікні
const NT_OWN =
  /використано$|^Вколото|^Профіль оновлено|^Позивний змінено|^Реєстрація|^Симулятор|^Вдягнуто|^Завдання фракції:|^Завдання лідера виконано|^Прийнято у|^Виключено з фракції:|^Покинув|^Досягнення|^Ти — /;
const NT_K = [
  [/^Завдання від лідера/, "journal", "ord"],
  [/^Інформація від/, "notes", "note"],
  [/завдання|^Виконано|: етап /i, "journal", "quest"],
  [/запис/i, "notes", "note"],
  [/^Отримано .*₴/, "money", "money"],
  [/мітк|мапу/i, "map", "map"],
  [/викид|контролер|^☠|мертв|убит/i, "events", "bad"],
];
const NT_I = {
  ord: '<path d="M4 10v4h3l9 5V5l-9 5zM19 9.500v5"/>',
  quest: '<path d="M6 3h12v18H6zM9 8h6M9 12h6M9 16h4"/>',
  note: '<path d="M4 5h16v14H4zM4 10h16M9 14h6"/>',
  money: '<circle cx="12" cy="12" r="8.500"/><path d="M10 8v8M14.500 8L10 12l4.500 4"/>',
  map: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14"/>',
  bad: '<path d="M12 3L22 20H2zM12 9v5M12 17v.500"/>',
  any: '<circle cx="12" cy="12" r="8.500"/><path d="M12 11v5M12 8v.500"/>',
};
const ntIc = k => `<svg viewBox="0 0 24 24">${NT_I[k] || NT_I.any}</svg>`;
let ntT = 0;
function ntAdd(m) {
  if (simQuiet || NT_OWN.test(m)) return;
  const [, go, k] = NT_K.find(q => q[0].test(m)) || [0, "events", "any"],
    n = { id: mId(), t: hhmm(), x: String(m).replace(/^☠ /, ""), go, k, nw: 1 };
  S.ntf = [n, ...(S.ntf || [])].slice(0, 40);
  setTimeout(() => {
    ntDraw();
    // банер не потрібен, коли гравець уже бачить вікно з результатом або сам екран цієї події
    if (!$("resBox").hidden || document.querySelector(".sale:not([hidden])") || S.dead || cur === go || !$("ntSh").hidden) return;
    $("ntB").innerHTML = `${ntIc(k)}<span>${esc(n.x)}</span>`;
    $("ntB").dataset.n = n.id;
    $("ntB").style.transform = "";
    $("ntB").classList.add("on");
    clearTimeout(ntT);
    ntT = setTimeout(() => $("ntB").classList.remove("on"), 5000);
  }, 60);
}
function ntDrop(id) {
  S.ntf = (S.ntf || []).filter(n => n.id !== id);
  save();
  ntDraw();
}
function ntDraw() {
  const L = S.ntf || [],
    nw = L.filter(n => n.nw).length;
  $("ntC").textContent = nw > 9 ? "9+" : nw || "";
  $("ntBell").classList.toggle("has", !!nw);
  $("ntL").innerHTML =
    L.map(
      n =>
        `<div class="nt${n.nw ? " nw" : ""}" data-n="${n.id}">${ntIc(n.k)}<button type="button" data-nopen><b>${esc(n.x)}</b><small>${n.t}</small></button><button type="button" class="nx" data-nx aria-label="Прибрати">✕</button></div>`,
    ).join("") || `<div class="nte">Нових сповіщень немає</div>`;
  $("ntAll").hidden = !L.length;
}
const shOpen = id => {
    $("ntB").classList.remove("on");
    $(id).hidden = false;
  },
  shClose = () => {
    if (!$("ntSh").hidden) {
      (S.ntf || []).forEach(n => (n.nw = 0));
      save();
    }
    $("ntSh").hidden = true;
    ntDraw();
  };
const ntOpen = () => {
  ntDraw();
  shOpen("ntSh");
};
const ntGo = id => {
  const n = (S.ntf || []).find(q => q.id === id);
  if (!n) return;
  shClose();
  ntDrop(id);
  $("ntB").classList.remove("on");
  if (n.go === "notes") nOpen = false;
  if (n.go === "journal") jOpen = false;
  tab(n.go);
};
$("ntBell").onclick = ntOpen;
$("ntB").onclick = () => ntGo($("ntB").dataset.n);
$("ntAll").onclick = () => {
  S.ntf = [];
  save();
  shClose();
};
$("ntL").onclick = e => {
  const r = e.target.closest("[data-n]");
  if (!r) return;
  if (e.target.closest("[data-nx]")) return ntDrop(r.dataset.n);
  if (e.target.closest("[data-nopen]")) ntGo(r.dataset.n);
};

const mdOpen = () => tab("more");
$("ntSh").addEventListener("click", e => {
  if (e.target === $("ntSh") || e.target.closest("[data-shx]")) shClose();
});

// ===== src/js/screens/character.js
// ---- блок «Персонаж»: проведи вбік — зворотний бік з останніми змінами ----
const chFlip = v => {
  const c = $("char");
  if (v) {
    const N = { hp: ["здоров'я", 1], rad: ["радіація", -1], suit: ["костюм", 1] };
    $("chB").innerHTML =
      `<b class="cht">Останні зміни</b>` +
      (S.ev
        .slice(0, 5)
        .map(x => {
          const g = !x.d ? "" : x.d * N[x.k][1] > 0 ? "good" : "bad";
          return `<div class="chr ${g}"><i>${x.t}</i><span>${esc(x.x)}</span><b>${x.d ? (x.d > 0 ? "+" : "−") + Math.abs(x.d) + " %" : ""}</b></div>`;
        })
        .join("") || `<div class="chr"><span>Подій ще немає</span></div>`);
  }
  c.classList.toggle("bk", v);
  c.classList.remove("fl");
  void c.offsetWidth;
  c.classList.add("fl");
};

// ===== src/js/screens/gestures.js
// ---- жести ----
{
  const scr = $("scr");
  let g = null;
  scr.addEventListener(
    "touchstart",
    e => {
      g = null;
      if (e.touches.length !== 1 || !S.prof.reg) return;
      const t = e.touches[0],
        c = q => e.target.closest(q),
        y0 = document.querySelector(".top").getBoundingClientRect().bottom,
        v = $("v-" + cur);
      let z = "";
      if (c("#ntB")) z = "ban";
      else if (c("#ntL .nt")) z = "row";
      else if (c("#ntSh")) z = "nt";
      else if (c(".sale, .kask, .rsk, .dead, #v-reg")) return;
      else if (c(".top") || (t.clientY < y0 + 56 && !c(".mapwrap") && v && v.scrollTop <= 0)) z = "top";
      else if (c("#bnav")) z = "nav";
      else if (c("#char")) z = "char";
      else return;
      g = { z, x: t.clientX, y: t.clientY, el: z === "row" ? c(".nt") : z === "ban" ? $("ntB") : null };
    },
    { passive: true },
  );
  scr.addEventListener(
    "touchmove",
    e => {
      if (!g || !g.el) return;
      const t = e.touches[0],
        dx = t.clientX - g.x,
        dy = t.clientY - g.y;
      if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
        g.el.style.transform = `translateX(${dx}px)`;
        g.el.style.opacity = Math.max(0.2, 1 - Math.abs(dx) / 260);
      }
    },
    { passive: true },
  );
  const end = e => {
    if (!g) return;
    const { z, x, y, el } = g,
      t = e.changedTouches[0],
      dx = t.clientX - x,
      dy = t.clientY - y,
      side = Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.4,
      up = dy < -40 && -dy > Math.abs(dx) * 1.3,
      dn = dy > 50 && dy > Math.abs(dx) * 1.3;
    g = null;
    if (el) el.style.transform = el.style.opacity = "";
    if (e.type === "touchcancel") return;
    if (z === "row" && side) return ntDrop(el.dataset.n);
    if (z === "ban" && (side || up)) {
      $("ntB").classList.remove("on");
      return ntDrop($("ntB").dataset.n);
    }
    if (z === "nt" && up && $("ntL").scrollTop + $("ntL").clientHeight >= $("ntL").scrollHeight - 2) return shClose();
    if (z === "top" && dn) return ntOpen();
    if (z === "nav" && up) return mdOpen();
    if (z === "char" && side && !S.tac) chFlip(!$("char").classList.contains("bk"));
  };
  scr.addEventListener("touchend", end, { passive: true });
  scr.addEventListener("touchcancel", end, { passive: true });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape") shClose();
  });
}

// ===== src/js/screens/button-sounds.js
// ---- звуки кнопок ----
$("sndRow").onclick = () => {
  S.snd = S.snd === 0 ? 1 : 0;
  save();
  stSync();
  if (S.snd) tone(1500, 0.03, "triangle", 0.05);
};
document.addEventListener(
  "click",
  e => {
    const b = e.target.closest("button, .mrow, [data-go]");
    if (!b || S.snd === 0 || b.disabled || !b.closest("#scr")) return;
    if (b.closest("#bnav")) tone(980, 0.03, "triangle", 0.05);
    else if (b.matches(".am, .rd")) [1250, 1700].forEach((f, i) => tone(f, 0.035, "triangle", 0.05, i * 0.045));
    else tone(1500, 0.022, "triangle", 0.045);
  },
  true,
);
ntDraw();

// ===== src/js/screens/find-transfer.js
// ---------- інформація лідеру: запис з Архіву ----------
// MARS|GIVE|ID~номер фракції~позивний~запис. Приймає лідер цієї фракції або заступник; у рейтинг і досягнення їм не йде.
// Хто лідер, КПК бійця дізнається з прийняття у фракцію або з першого завдання (S.ldId) — тоді запис іде ще й через інтернет.
function ldKnow(id, f) {
  if (!/^[A-Z0-9]{3,8}$/.test(id || "") || id === MY_ID) return;
  S.ldId = id;
  S.ldF = f;
}
function giveTake(id) {
  const [pid, f, cs, nid] = id.split("~"),
    fac = FACS[+f],
    n = NOTES[nid];
  if (!n) return { e: packLoaded ? "Запис пошкоджено" : "Матеріали гри не завантажено. Відкрий Архів і натисни «Завантажити»." };
  if (pid === MY_ID) return { e: "Це твій власний запис. Його сканує лідер" };
  if (!cmdFac()) return { e: "Інформацію може прийняти лише лідер фракції або заступник" };
  if (cmdFac() !== fac) return { e: `Цей гравець не з твоєї фракції (${fac || "невідома"})` };
  sqAdd(pid, cs);
  const had = S.notes[nid],
    who = cs || pid;
  if (!had) {
    S.notes[nid] = { at: hhmm(), read: false, by: who };
    log(`Інформація від ${who}: ${n.n}`);
    mark("notes");
  }
  if (!ldNet) {
    nSel = nid;
    nOpen = true;
    nKey = "";
    S.notes[nid].read = true;
  }
  save();
  draw();
  if (!ldNet) {
    tab("notes");
    drawN();
  }
  return { ok: had ? `«${n.n}» вже є у твоєму архіві` : `«${n.n}»\nПередав: ${who}` };
}
function giveShow(nid) {
  const raw = mk("GIVE", `${MY_ID}~${FACS.indexOf(S.faction)}~${mkCln(S.prof.cs).slice(0, 20)}~${nid}`),
    o = qrShow(
      {
        h: "Інформація для лідера",
        t: NOTES[nid].n,
        n: `Лідер фракції ${S.faction} або заступник відкриває «Фракція» → «Прийняти інформацію». Запис лишиться і в тебе.`,
      },
      [{ raw }],
    );
  if (S.ldId && S.ldF === S.faction) ldSend(raw, [S.ldId], o);
}
// кнопка внизу кожного запису, завжди на видноті; Вільним — пояснення, чому її немає
const giveBtn = () =>
    S.leader || S.faction === "Вільні" ? "" : `<button class="btn am" type="button" id="nGive">Поділитися з лідером</button>`,
  giveNote = () => (S.leader || S.faction !== "Вільні" ? "" : `<p class="note">Щоб ділитися записами з лідером, вступи у фракцію.</p>`);
// ---- лідер: прийняти інформацію ----
const infoIds = () =>
  Object.keys(S.notes)
    .filter(id => S.notes[id].by && NOTES[id])
    .reverse();
const infoHtml = L =>
  L.length
    ? `<div class="grp">Отримана інформація</div>` +
      L.map(
        id =>
          `<div class="ldm"><button type="button" class="h" data-inf="${esc(id)}"><span><b style="font-size:15px">${NOTES[id].n}</b><small>Від: ${esc(S.notes[id].by)} · ${esc(S.notes[id].at)}</small></span>${S.notes[id].read ? "" : "<em>нове</em>"}</button></div>`,
      ).join("")
    : "";
$("ldInfo").onclick = e => {
  const b = e.target.closest("[data-inf]");
  if (!b) return;
  tab("notes");
  nGo(b.dataset.inf);
};
$("ldInfB").onclick = () =>
  scanLive(d => {
    const c = $("joinCard"),
      ok = /^MARS\|(GIVE|MRK)\|/.test(String(d).trim()),
      r = ok ? useCode(d) : { e: "Це не інформація. Боєць відкриває запис в «Архіві» й натискає «Поділитися з лідером»." };
    c.hidden = !r.e;
    if (!r.e) return;
    c.style.borderLeftColor = "var(--red)";
    c.innerHTML = `<span style="color:#ff8a76">${esc(r.e)}</span>`;
  });

// ===== src/js/screens/scratched-text.js
// ---- надряпаний напис: кожна літера — кілька прямих подряпин «звідки-куди». Точка — дві цифри: x 0–4, y 0–7 ----
const SCR = {
  А: "0620 2046 1333",
  Б: "0040 0006 0333 3344 4445 4536 3606",
  В: "0006 0030 3041 4123 0323 2344 4436 3606",
  Г: "0600 0040",
  Ґ: "0601 0131 3130",
  Д: "1015 1030 3035 0545 0507 4547",
  Е: "0006 0040 0333 0646",
  Є: "4120 2002 0204 0426 2645 0333",
  Ж: "0046 4006 2026",
  З: "0120 2031 3123 2334 3426 2605 1323",
  И: "0006 0640 4046",
  І: "2026",
  Ї: "2226 1011 3031",
  Й: "0106 0641 4146 1020 2030",
  К: "0006 4003 0346",
  Л: "0620 2040 4046",
  М: "0600 0024 2440 4046",
  Н: "0006 4046 0343",
  О: "2002 0204 0426 2644 4442 4220",
  П: "0600 0040 4046",
  Р: "0600 0030 3042 4233 3303",
  С: "4120 2002 0204 0426 2645",
  Т: "0040 2026",
  У: "0023 4016",
  Ф: "2026 2011 1113 1324 2443 4341 4120",
  Х: "0046 4006",
  Ц: "0005 0535 3035 3547",
  Ч: "0003 0343 4046",
  Ш: "0006 0646 4640 2026",
  Щ: "0006 0646 4640 2026 4647",
  Ь: "0006 0636 3634 3403",
  Ю: "0006 0323 3021 2125 2536 3645 4541 4130",
  Я: "4640 4010 1001 0103 0343 2306",
  Ы: "0006 0625 2523 2303 4046",
  Э: "0120 2042 4244 4426 2605 1343",
  Ъ: "0010 1016 1636 3634 3413",
  A: "0620 2046 1333",
  B: "0006 0030 3041 4123 0323 2344 4436 3606",
  C: "4120 2002 0204 0426 2645",
  D: "0006 0635 3542 4220 2000",
  E: "0006 0040 0333 0646",
  F: "0006 0040 0333",
  G: "4120 2002 0204 0426 2644 4423",
  H: "0006 4046 0343",
  I: "2026",
  J: "4044 4426 2605",
  K: "0006 4003 0346",
  L: "0006 0636",
  M: "0600 0024 2440 4046",
  N: "0600 0046 4640",
  O: "2002 0204 0426 2644 4442 4220",
  P: "0600 0030 3042 4233 3303",
  Q: "2002 0204 0426 2644 4442 4220 2447",
  R: "0600 0030 3042 4233 3303 2346",
  S: "4110 1002 0244 4436 3605",
  T: "0040 2026",
  U: "0005 0526 2645 4540",
  V: "0026 2640",
  W: "0016 1623 2336 3640",
  X: "0046 4006",
  Y: "0023 4023 2326",
  Z: "0040 4006 0646",
  0: "2002 0204 0426 2644 4442 4220",
  1: "0220 2026",
  2: "0110 1030 3042 4206 0646",
  3: "0040 4023 2344 4426 2605",
  4: "3036 3004 0444",
  5: "4000 0003 0333 3345 4526 2605",
  6: "3002 0205 0526 2645 4533 3303",
  7: "0040 4016",
  8: "2001 0123 2341 4120 2304 0426 2644 4423",
  9: "4313 1302 0220 2040 4036",
  "-": "0333",
  _: "0646",
  "!": "2024 2526",
  "'": "2011",
  "’": "2011",
};
function scratch(tx) {
  let r = 7,
    x = 0,
    lo = "",
    hi = "";
  for (const c of tx) r = (r * 31 + c.charCodeAt(0)) >>> 0;
  const rnd = q => {
    r = (Math.imul(r, 1103515245) + 12345) >>> 0;
    return ((r >>> 8) / 16777216 - 0.5) * q;
  };
  for (const c of tx.toUpperCase()) {
    const g = SCR[c];
    if (!g) {
      x += 2.4;
      continue;
    }
    const seg = g.split(" ").map(s => [...s].map(Number)),
      mn = Math.min(...seg.map(s => Math.min(s[0], s[2]))),
      mx = Math.max(...seg.map(s => Math.max(s[0], s[2]))),
      dy = rnd(0.8);
    for (const [x1, y1, x2, y2] of seg) {
      const L = Math.hypot(x2 - x1, y2 - y1) || 1,
        ux = (x2 - x1) / L,
        uy = (y2 - y1) / L;
      // основна подряпина й дві тонкі поруч; кінці гострі й трохи вилазять
      for (let n = 0; n < 3; n++) {
        const a = 0.1 + Math.abs(rnd(0.8)),
          b = 0.1 + Math.abs(rnd(1)),
          j = n ? 0.42 : 0.12,
          w = (n ? 0.09 : 0.23) + Math.abs(rnd(0.12)),
          p = [x + x1 - mn - ux * a + rnd(j), y1 - uy * a + rnd(j) + dy, x + x2 - mn + ux * b + rnd(j), y2 + uy * b + rnd(j) + dy],
          m = [p[0] * 0.6 + p[2] * 0.4, p[1] * 0.6 + p[3] * 0.4],
          f = (o, k) =>
            "M" +
            [p[0], p[1], m[0] - uy * w * k, m[1] + ux * w * k, p[2], p[3], m[0] + uy * w * k, m[1] - ux * w * k]
              .map(v => (v + o).toFixed(2))
              .join(" ") +
            "Z";
        lo += f(0.13, 1.7);
        hi += f(0, 1);
      }
    }
    x += mx - mn + 1.5;
  }
  return `<svg viewBox="-0.8 -1.2 ${(x + 0.2).toFixed(1)} 8.8" preserveAspectRatio="xMidYMid meet"><path d="${lo}" fill="#000" opacity=".8"/><path d="${hi}" fill="#ead9b6"/></svg>`;
}

// ===== src/js/screens/faction-look.js
// ---- вигляд за фракцією й плитка архіву ----
S.marks && S.marks.forEach(m => MK[m.t] || (m.t = "point")); // мітки виду, якого вже немає
let facKey = "";
// позивний на корпусі: довгий зменшується рівно настільки, щоб уміститися на площадку
function nameFit() {
  const e = $("frN");
  e.style.setProperty("--fit", 1);
  if (e.clientWidth) e.style.setProperty("--fit", e.scrollWidth > e.clientWidth ? ((e.clientWidth / e.scrollWidth) * 0.98).toFixed(3) : 1);
}
document.fonts.ready.then(nameFit);
function facLook() {
  const all = nAll(),
    nw = all.filter(id => !S.notes[id].read).length,
    last = all.find(id => !S.notes[id].read) || all[0],
    k = [cur === "reg", S.faction, S.prof.cs, S.prof.avatar, (S.prof.photo || "").length, all.length, nw, last].join("|");
  if (k === facKey) return;
  facKey = k;
  document.body.dataset.f = (cur === "reg" && $("regFac").value) || S.faction || "Вільні";
  $("mdFace").src = S.prof.photo || "img/avatars/" + (S.prof.avatar || "a1") + ".webp";
  $("mdName").textContent = S.prof.cs || "Без позивного";
  $("mdFac").textContent = S.faction || "Вільні";
  // на корпусі — позивний, у МСОП замість нього службовий ID
  const cs = S.faction === "МСОП" ? "ID " + MY_ID : (S.prof.cs || "").trim();
  if (S.faction === "Бандити") $("frN").innerHTML = scratch(cs);
  else $("frN").textContent = cs;
  requestAnimationFrame(nameFit);
  $("ntN").textContent = last ? NOTES[last].n : "Поки порожньо";
  $("ntS").textContent = last
    ? nPl(all.length, "запис", "записи", "записів") + (nw ? ` · ${nPl(nw, "новий", "нові", "нових")}` : "")
    : "Скануй знайдені QR";
  $("nTile").classList.toggle("nw", !!nw);
}

// ===== src/js/screens/registration-steps.js
// ---- реєстрація: спершу перевірка телефона, датчик і матеріали, потім анкета ----
const RG_CH = [
  ["bt", "Bluetooth для датчика", () => btOk()],
  ["cam", "Камера для QR", () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && polOk("camera"))],
  ["gps", "Геолокація для мапи", () => !!navigator.geolocation && polOk("geolocation")],
  [
    "mem",
    "Пам'ять для збереження гри",
    () => {
      try {
        localStorage.setItem("kpk-try", "1");
        localStorage.removeItem("kpk-try");
        return true;
      } catch {
        return false;
      }
    },
  ],
];
function regCheck() {
  $("rgCh").innerHTML = RG_CH.map(([k, n, f]) => {
    const ok = f();
    return `<li class="${ok ? "ok" : "no"}"><span>${n}</span><b>${ok ? "Є" : "Немає"}</b></li>`;
  }).join("");
}
const regStep = n => {
  $("v-reg").dataset.st = n;
  $("v-reg").scrollTop = 0;
};
regCheck();
regStep(1);
$("rgNext").onclick = () => regStep(2);
$("rgBack").onclick = () => regStep(1);
$("regFac").addEventListener("change", e => {
  document.body.dataset.f = e.target.value;
});

// ===== src/js/screens/settings.js
// ---- налаштування ----
const stSync = () => {
  $("stTac").setAttribute("aria-checked", !!S.tac);
  $("stFs").setAttribute("aria-checked", fsFull());
  $("sndRow").setAttribute("aria-checked", S.snd !== 0);
  $("stPk").textContent = packLoaded ? "Завантажено" : "Не завантажено";
  const on = !!(sensDev && sensDev.gatt && sensDev.gatt.connected);
  $("mdSn").textContent = on ? "На зв'язку" : btOk() ? "Підключити" : "Немає Bluetooth";
  const nw = (S.ntf || []).filter(n => n.nw).length;
  $("mdNt").textContent = nw ? nPl(nw, "нове", "нові", "нових") : "";
  $("mdEv").textContent = "";
  $("mdSv").textContent = isOrg() ? "" : "Пароль";
};
$("stTac").onclick = () => {
  S.tac = S.tac ? 0 : 1;
  save();
  tacPlace();
  stSync();
};
$("stFs").onclick = () => {
  fsToggle().then(stSync);
};
document.addEventListener("fullscreenchange", stSync);
$("stPack").onclick = () => $("packBtn").click();
$("mdBell").onclick = ntOpen;
function sensTap() {
  if (!btOk()) return alert("Тут немає Bluetooth. Відкрий КПК у Chrome на Android або в Bluefy на iPhone.");
  if (!sensWant) return sensConnect();
  if (!(sensDev && sensDev.gatt && sensDev.gatt.connected)) return alert("Шукаю датчик. Перевір, чи він увімкнений і чи поруч.");
  sure("Відключити датчик?", sensOff);
}
$("mdSens").onclick = sensTap;
setInterval(() => (cur === "more" || cur === "set") && stSync(), 1000);

// ===== src/js/screens/motion-permission.js
// ---- компас: дозвіл телефона ----
// Дані є лише там, де браузер їх дає. Якщо за 1,5 с нічого не прийшло — кажемо чому, а не показуємо вигадане.
async function motOn() {
  try {
    const D = window.DeviceOrientationEvent;
    if (D && D.requestPermission) await D.requestPermission();
  } catch {}
}
// двома пальцями збільшується мапа, а не вся сторінка
["gesturestart", "gesturechange"].forEach(t => document.addEventListener(t, e => e.preventDefault(), { passive: false })); // iPhone
document.addEventListener("touchmove", e => e.touches.length > 1 && e.cancelable && e.preventDefault(), { passive: false });

// ===== src/js/screens/dialogs.js
// ---- вікна «Так / Ні» й повідомлення: власні, бо системні закриті у вбудованій сторінці ----
function sure(tx, yes) {
  $("sureT").textContent = tx;
  $("sureBox").hidden = false;
  $("sureY").onclick = () => {
    $("sureBox").hidden = true;
    yes();
  };
}
$("sureN").onclick = () => {
  $("sureBox").hidden = true;
};
function alert(tx) {
  showRes({ e: String(tx), msg: 1 });
}
function prompt(tx, v) {
  showRes({ ok: tx + "\n" + v, msg: 1 });
}
$("svcPass").addEventListener("keydown", e => {
  if (e.key === "Enter") $("svcLogin").click();
});

// ---- фігура костюма: дотик відкриває екіпіювання, ремонт уже там ----
$("suitPic").onclick = () => document.querySelector("#v-state .psu").click();

// ===== src/js/screens/faction-cash.js
// ---------- каса фракції (у Бандитів — общак): тримає її КПК лідера ----------
// Початкову суму організатор кладе в QR призначення лідера (поле k). Видача йде звичайним переказом MARS|PAY, тож боєць може мати й старішу версію.
const ksName = f => (f === "Бандити" ? "Общак" : "Каса фракції"),
  ksTo = f => (f === "Бандити" ? "в общак" : "у касу"),
  ksFrom = f => (f === "Бандити" ? "з общака" : "з каси");
function ksGet(f = S.leader) {
  S.kasa = S.kasa || {};
  return (S.kasa[f] = S.kasa[f] || { bal: 0, h: [] });
}
function ksAdd(a, w, f = S.leader) {
  const k = ksGet(f);
  k.bal += a;
  k.h = [{ a, w, t: hhmm() }, ...k.h].slice(0, 20);
  ldKey = "";
}
// початкова сума зараховується один раз на цей телефон
function ksInit(f, a) {
  const k = ksGet(f);
  if (!(a > 0) || k.init) return 0;
  k.init = 1;
  ksAdd(a, "Початкова сума від організатора", f);
  return a;
}
function ksDraw() {
  const box = $("ksBox");
  box.hidden = !S.leader;
  if (!S.leader) return;
  const k = ksGet();
  $("ksT").textContent = ksName(S.leader);
  $("ksB").textContent = k.bal + " ₴";
  $("ksH").innerHTML =
    k.h
      .map(
        x =>
          `<div class="tx"><span>${esc(x.t)} · ${esc(x.w)}</span><b class="${x.a > 0 ? "plus" : "minus"}">${x.a > 0 ? "+" : "−"}${Math.abs(x.a)} ₴</b></div>`,
      )
      .join("") || `<div class="note">Операцій ще немає.</div>`;
}
// вікно: m — out (видати), in (внесок), rw (нагорода за завдання)
let ksM = null;
function ksOpen(m, o) {
  ksM = { m, o, who: (o && o.to && sqIn().find(q => q.id === o.to)) || null };
  $("kwT").textContent = m === "in" ? "Внесок " + ksTo(S.leader) : m === "rw" ? "Видати нагороду" : "Видати " + ksFrom(S.leader);
  $("kwN").textContent = m === "rw" ? "За завдання: " + o.t : m === "in" ? "Впиши суму. Боєць відсканує рахунок і заплатить." : "";
  $("kwA").value = m === "rw" ? o.rw : "";
  $("kwL").textContent = m === "in" ? "" : `${ksName(S.leader)}: ${ksGet().bal} ₴`;
  $("kwE").textContent = "";
  $("kwP").hidden = m === "in";
  ksWho();
  $("kwBox").hidden = false;
}
function ksWho() {
  if (ksM.m === "in") return ($("kwGo").textContent = "Показати рахунок");
  const L = sqIn().filter(q => q.id !== MY_ID);
  if (ksM.who && !L.some(q => q.id === ksM.who.id)) L.unshift(ksM.who);
  $("kwW").innerHTML =
    L.map(
      q =>
        `<button type="button" class="btn${ksM.who && ksM.who.id === q.id ? " am" : ""}" data-kw="${esc(q.id)}">${esc(q.cs || q.id)}</button>`,
    ).join("") || `<div class="note">У списку ще немає бійців. Відскануй його «Мій QR».</div>`;
  $("kwGo").textContent = "Видати";
}
$("kwW").onclick = e => {
  const b = e.target.closest("[data-kw]");
  if (!b) return;
  ksM.who = sqIn().find(q => q.id === b.dataset.kw) || ksM.who;
  $("kwE").textContent = "";
  ksWho();
};
$("kwS").onclick = () =>
  scanLive(d => {
    const p = String(d || "")
        .trim()
        .split("|"),
      bad = t => ($("kwE").textContent = t);
    if (p[0] !== "MARS" || p[1] !== "ID" || p.length !== 4) return bad("Це не код гравця. Потрібен його «Мій QR».");
    if (sig(p[1] + p[2]) !== p[3]) return bad("ПІДРОБКА: підпис не збігається");
    const [id, ...nm] = p[2].split("."),
      full = nm.join("."),
      g = (full.match(/~(\d)$/) || [])[1];
    if (id === MY_ID) return bad("Це твій власний ID");
    if (g !== undefined && FACS[+g] !== S.leader) return bad(`Цей гравець не з твоєї фракції (${FACS[+g] || "невідома"})`);
    ksM.who = { id, cs: idName(full) };
    sqAdd(id, ksM.who.cs);
    bad("");
    ksWho();
  });
$("kwNo").onclick = () => {
  $("kwBox").hidden = true;
};
$("kwGo").onclick = () => {
  const a = Math.floor(+$("kwA").value),
    { m, o, who } = ksM,
    bad = t => ($("kwE").textContent = t);
  if (!(a > 0)) return bad("Вкажи суму");
  if (m === "in") {
    $("kwBox").hidden = true;
    billOpen(a, "Внесок " + ksTo(S.leader));
    S.bill.kasa = S.leader;
    save();
    return;
  }
  if (!who) return bad("Обери бійця або відскануй його QR");
  if (a > ksGet().bal) return bad(`Не вистачає: ${ksGet().bal} ₴`);
  const nm = who.cs || who.id,
    p = commit(() => ksPay(a, m, o, who, nm));
  $("kwBox").hidden = true;
  if (!p) return showRes({ e: SAVE_ERR });
  tone(1200, 0.1);
  draw();
  drawLead();
  payShow(p);
  outsFlush();
};
function ksPay(a, m, o, who, nm) {
  S.payN++;
  ksAdd(-a, (m === "rw" ? "Нагорода: " : "Видано: ") + nm);
  const p = {
    n: S.payN,
    code: mk("PAY", `${MY_ID}.${S.payN}.${a}.${who.id}.0.${pTx((S.leader === "Бандити" ? "Общак" : "Каса") + " " + S.leader, 20)}`),
    to: who.id,
    name: who.cs,
    amt: a,
    what: m === "rw" ? "нагорода" : ksFrom(S.leader),
    t: hhmm(),
    sent: 0,
    kasa: 1,
  };
  outsAdd(p);
  if (m === "rw") (o.pd = o.pd || []).push(nm);
  return p;
}
$("ksOut").onclick = () => ksOpen("out");
$("ksIn").onclick = () => ksOpen("in");
// ---- організатор: скільки грошей отримає кожна фракція ----
function ksCfgDraw() {
  const c = S.ksCfg || {};
  $("gKs").innerHTML = FACS.slice(1)
    .map(
      f =>
        `<div><label>${f === "Бандити" ? "Бандити · общак" : f}</label><input class="f" type="number" inputmode="numeric" min="0" step="100" placeholder="0" data-ks="${f}" value="${c[f] || ""}"></div>`,
    )
    .join("");
}
$("gKs").addEventListener("input", e => {
  const i = e.target.closest("[data-ks]");
  if (!i) return;
  S.ksCfg = S.ksCfg || {};
  S.ksCfg[i.dataset.ks] = Math.max(0, Math.floor(+i.value) || 0);
  save();
});

// ===== src/js/screens/quest-map.js
// ---- відстеження: лише одне завдання й лише те, яке гравець обрав сам (S.trk) ----
// у списку: «Відстежувати» веде на мапу до пульсуючої мітки, повторний дотик знімає відстеження
const trkBtn = (id, trk) =>
  `<button type="button" class="jtr" data-trk="${id}" aria-pressed="${id === trk}">${id === trk ? "Відстежується" : "Відстежувати"}</button>`;
const trkBig = (id, trk) =>
  `<button class="btn am" type="button" data-trk="${id}">${id !== trk ? "Відстежувати" : taskPt(id) ? "Показати на мапі" : "Відстежується"}</button>`;
function trkTap(id) {
  if (trackedQuest() !== id) return questMap(id);
  S.trk = "";
  jKey = "";
  save();
  draw();
  drawJ();
}
function questMap(id) {
  S.trk = id;
  jKey = "";
  save();
  if (isOrd(id)) delete S.orders[id].nw;
  const p = taskPt(id);
  draw();
  drawJ();
  if (!p && isOrd(id)) return; // лідер не вказав місця: завдання видно на головному екрані
  if (!p) return alert("Для цього завдання точки на мапі поки немає. Воно відстежується на головному екрані.");
  layers.quest = 1;
  document.querySelector('#layers [data-l="quest"]').classList.add("on");
  mapGo(p[0], p[1]);
  mCur = null;
  mSel = "q:" + id;
  drawMap(true);
}

// ===== src/js/screens/fullscreen.js
// ---------- на весь екран ----------
const fsOn = () =>
  !!(
    document.fullscreenElement ||
    navigator.standalone ||
    matchMedia("(display-mode: fullscreen)").matches ||
    matchMedia("(display-mode: standalone)").matches
  );
const goFs = () => {
  try {
    if (!fsOn() && document.fullscreenEnabled) document.documentElement.requestFullscreen({ navigationUI: "hide" }).catch(() => {});
  } catch (e) {}
};
$("fsTop").onclick = () => fsToggle();
$("fsTop").hidden = matchMedia("(display-mode: fullscreen)").matches || matchMedia("(display-mode: standalone)").matches;
if (localStorage.getItem("kpk-fs") !== "off")
  document.addEventListener(
    "click",
    function once() {
      document.removeEventListener("click", once);
      goFs();
    },
    { once: true },
  );
function fsFull() {
  return !!document.fullscreenElement;
}
const fsDraw = () => $("fsTop").classList.toggle("on", fsFull());
document.addEventListener("fullscreenchange", fsDraw);
fsDraw();

async function fsToggle() {
  if (document.fullscreenElement) return document.exitFullscreen();
  try {
    if (!document.fullscreenEnabled) throw 0;
    await document.documentElement.requestFullscreen({ navigationUI: "hide" });
  } catch {
    fsDenied();
  }
}
function fsDenied() {
  alert("Цей браузер не дає розгорнути КПК на весь екран. На Android відкрий його в Chrome.");
}

// ===== src/js/core/draw.js
// ---------- малювання ----------
// те, що видно лише на своєму екрані: малюється, коли він відкритий (його ж кличе tab)
const SCREENS = {
  more: () => drawRate(),
  rate: () => drawRate(),
  ach: () => (drawAch(), drawSum()),
  card: () => drawProf(),
  profedit: () => drawProf(),
  reg: () => drawProf(), // ті самі аватарки
  events: () => drawLog(),
  money: () => drawAccount(),
  trade: () => drawKasa(),
};
function drawScreen(v) {
  if (SCREENS[v]) SCREENS[v]();
}
function drawLog() {
  put(
    "log",
    S.log
      .map((l, i) => {
        const tm = l.slice(0, 5),
          m = l.slice(6).replace(/^☠ /, ""),
          c = /Загинув|Смертельна|вичерпано/.test(m) ? "bad" : /використано|Відродився/.test(m) ? "ok" : "",
          ic = c === "bad" ? "×" : c === "ok" ? "+" : "!";
        return `<div class="item ${c} ${i === 0 ? "sel" : ""}"><span class="ic"><b>${ic}</b></span><span><div class="tt">${esc(m)}</div><div class="ss">${tm}</div></span></div>`;
      })
      .join("") || `<div class="note">Подій ще немає.</div>`,
  );
}
function drawAccount() {
  txt("bal", S.bal + " ₴");
  put(
    "hist",
    S.hist
      .map(
        h =>
          `<div class="tx"><span>${h.t} · ${esc(h.what)}</span><b class="${h.amt > 0 ? "plus" : "minus"}">${h.amt > 0 ? "+" : ""}${h.amt} ₴</b></div>`,
      )
      .join("") || `<div class="note">Операцій ще немає.</div>`,
  );
  drawMoney();
}
function draw() {
  if (simQuiet) return;
  // без реєстрації доступний лише її екран
  $("bnav").hidden = !S.prof.reg;
  if (!S.prof.reg && cur !== "reg") tab("reg");
  if (S.prof.reg) showHint();
  detSt();
  txt("mAch", `${Object.keys(S.ach).length} з ${achTotal()} · бонуси діють до кінця гри`);
  {
    const a = taskAct().length;
    txt("mJrn", a ? "Активних завдань: " + a : "Активних завдань немає");
  }
  txt("mProf", (S.prof.cs || "Заповни профіль") + (S.prof.spec ? " · " + S.prof.spec : ""));
  {
    const f = cmdFac();
    if (f) {
      txt("ldRowT", S.leader ? "Лідер фракції" : "Заступник лідера");
      txt("mLead", `${f} · у списку: ${sqIn().length}`);
      if (cur === "lead") drawLead();
    } else if (cur === "lead") tab("more");
  }
  if (mapOn()) drawMap();
  drawSuit();
  checkAch();
  drawScreen(cur);
  drawJ();
  drawN();
  drawGame();
  const ra = canReanim();
  $("reanim").hidden = !ra;
  if (ra) $("reT").textContent = mmss(P().reanim - (S.t - S.deadAt));
  txt("clock", hhmm());
  $("link").classList.add("on");
  txt("who", csName() + " · " + S.faction);
  {
    const sw = $("sensWarn"),
      tx = S.sim
        ? "Симулятор · " + (PLACES.find(x => x.k === S.place) || {}).n + " · час ×" + S.speed + " — відкрити панель"
        : "⚠ ДАТЧИК НЕ ПІДКЛЮЧЕНО — натисни, щоб підключити";
    sw.classList.toggle("simon", !!S.sim);
    if (sw.textContent !== tx) sw.textContent = tx;
    if (S.sim) sw.hidden = cur === "sim";
    else sw.hidden = !S.prof.reg || cur === "detector" || !!(sensDev && sensDev.gatt && sensDev.gatt.connected);
  }
  $("hpBar").style.width = S.hp + "%";
  txt("hpTx", Math.round(S.hp) + " %");
  $("hpWrap").classList.toggle("low", S.hp < 25);
  $("radBar").style.width = S.rad + "%";
  txt("radTx", Math.round(S.rad) + " %");
  if (S.log[0] !== seenLog) {
    seenLog = S.log[0];
    mark("state");
  }
  requestAnimationFrame(fitEv);
  const hk = `${S.hist.length}|${S.hist[0]?.t}|${S.hist[0]?.what}`;
  if (hk !== seenHist) {
    seenHist = hk;
    mark("money");
  }
  const e = emiPhase();
  const t =
    S.place === "anomMid"
      ? "⚠ Аномалія поруч: −70 % за хвилину"
      : S.place === "anomWeak"
        ? "⚠ Аномалія неподалік: −30 % за хвилину"
        : S.place.startsWith("rad")
          ? "☢ Радіоактивна пляма"
          : ownBase()
            ? "✚ Своя база: лікування +10 % за хвилину"
            : isBase(S.place)
              ? `Чужа база — тут не відродишся (тобі: ${reviveWhere()})`
              : S.place === "shelter"
                ? "Укриття"
                : "Загроз поруч немає";
  const th = $("threat");
  {
    const h = S.rad >= P().thr ? radHurt(S.rad) : 0;
    th.textContent = !h ? t : t.startsWith("Загроз") ? `☢ Радіація: −${h} % здоров'я за хвилину` : t + ` · доза −${h} %/хв`;
  }
  th.className =
    "threat " +
    (S.place.startsWith("anom") || S.rad >= P().thr
      ? "bad"
      : S.place.startsWith("rad") || (isBase(S.place) && !ownBase())
        ? "warn"
        : ownBase() || S.place === "shelter"
          ? "good"
          : "");
  const chips = [];
  if (S.anabio && S.anabio === S.emiStart && emiPhase()) chips.push(`<span class="chip a">Анабіотик: викид не страшний</span>`);
  if (S.sciUntil > S.t) chips.push(`<span class="chip a">Наукова аптечка: радіація −5 % · ${Math.ceil((S.sciUntil - S.t) / 60)} хв</span>`);
  if (S.anabioN && !e) chips.push(`<span class="chip">Анабіотик у запасі: ${S.anabioN}</span>`);
  if (S.vodkaUntil - S.t > 3600) S.vodkaUntil = S.t + 3600;
  if (S.vodkaUntil > S.t) chips.push(`<span class="chip a">Горілка ${Math.ceil((S.vodkaUntil - S.t) / 60)} хв</span>`);
  if (S.hp < 25 && !S.dead) chips.push(`<span class="chip" style="color:var(--red);border-color:var(--red)">мало здоров'я</span>`);
  put("chips", chips.join(""));
  {
    const tq = trackedQuest() || taskAct()[0], // нічого не відстежується — найсвіжіше завдання
      hq = $("homeQuest");
    hq.hidden = !tq;
    if (tq) {
      const o = isOrd(tq) && S.orders[tq],
        q = QUESTS[tq],
        st = S.quests[tq];
      const more = taskAct().length - 1;
      hq.querySelector(".hql").textContent = "Завдання" + (more ? ` · у журналі ще ${more}` : "");
      txt("hqN", o ? o.t : q.n);
      put("hqB", o ? "" : q.steps.map((_, i) => `<i class="${i < st.step ? "d" : i === st.step ? "c" : ""}"></i>`).join(""));
      if (o) put("hqS", ordInfo(o));
      else txt("hqS", "Етап " + (st.step + 1) + "/" + q.steps.length + ": " + q.steps[Math.min(st.step, q.steps.length - 1)]);
    }
    put(
      "homeEv",
      S.log
        .slice(0, 3)
        .map(l => `<div class="er"><i>${esc(l.slice(0, 5))}</i><span>${esc(l.slice(6).replace(/^☠ /, ""))}</span></div>`)
        .join(""),
    );
  }
  const ec = $("emiCard");
  ec.hidden = !e;
  if (e) {
    const safe = S.place === "shelter" || isBase(S.place) || S.anabio === S.emiStart;
    ec.style.borderColor = "var(--red)";
    const mm = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
    put(
      "emiTx",
      e.w !== undefined
        ? `<b style="color:var(--red)">☢ ВИКИД ЧЕРЕЗ ${mm(e.w)}</b><br>${S.anabio === S.emiStart ? "Анабіотик вколото — переживеш викид де завгодно." : "Біжи до маяка укриття або бази."}`
        : `<b style="color:var(--red)">☢ ВИКИД ТРИВАЄ ${mm(e.on)}</b><br>${safe ? (S.anabio === S.emiStart ? "Анабіотик діє — ти переживеш викид." : "Ти в укритті.") : "Ти просто неба — без укриття смерть за 1 хв!"}`,
    );
    const ana = S.anabioN && S.anabio !== S.emiStart && !S.dead;
    $("anaBtn").hidden = !ana;
    if (ana) txt("anaBtn", `Вколоти анабіотик (є ${S.anabioN})`);
  }
  $("dead").classList.toggle("on", S.dead && cur !== "sim" && cur !== "find");
  $("dSim").hidden = !S.sim;
  txt("why", S.why);
  if (S.dead && dIdKey !== idCode()) {
    dIdKey = idCode();
    txt("dId", MY_ID);
    qrInto($("dIdQr"), dIdKey);
  }
  {
    const ph = !S.dead ? "" : S.reviveStart ? "cnt" : canReanim() ? "down" : S.zombie ? "zomb" : "walk",
      rv = P().revive,
      d = $("dead");
    d.classList.toggle("zomb", ph === "zomb");
    // згортається лише в мить переходу, щоб перемальовування не закривало відкрите гравцем
    if (d.dataset.ph !== ph) {
      d.dataset.ph = ph;
      $("dSvc").open = false;
    }
    d.classList.toggle("cnt", ph === "cnt");
    txt("dIc", ph === "zomb" ? "☣" : ph === "cnt" ? "↻" : "!");
    txt("dTitle", ph === "zomb" ? "ТИ ЗОМБОВАНИЙ" : ph === "cnt" ? "ВІДРОДЖЕННЯ" : "ТИ ЗАГИНУВ");
    $("zombie").hidden = ph !== "zomb";
    const ctl = /контролер/.test(S.why || "");
    $("zCtl").hidden = !ctl;
    txt("zGo", ctl ? "Якщо вказівок контролера немає, іди до своєї бази:" : "Іди до своєї бази:");
    txt("zWhere", reviveWhere());
    $("revBlock").hidden = ph !== "cnt";
    txt("revT", mmss(Math.max(0, rv - S.revive)));
    txt(
      "where",
      ph === "down"
        ? "Лежи на місці й чекай напарника. Якщо він не встигне — іди на базу."
        : ph === "walk"
          ? `Іди до своєї бази: ${reviveWhere()}. У гру не втручайся.`
          : ph === "cnt"
            ? "Відлік іде. Можна ходити по базі, але виходити з неї заборонено, доки КПК не оживе."
            : "",
    );
    txt(
      "revHint",
      ph === "walk"
        ? `Біля маяка почнеться відлік ${mmss(rv)}.`
        : ph === "zomb"
          ? `Біля маяка бази почнеться відлік ${mmss(rv)}. Датчик гарчить — інші знають, що ти зомбі.`
          : ph === "down"
            ? `Далі: маяк своєї бази → відлік ${mmss(rv)}.`
            : "",
    );
  }
  $("rev").style.width = Math.min(100, (S.revive / P().revive) * 100) + "%";
  facLook();
  simDraw();
}
if (S.sim && !isOrg()) simStop();
else draw();
if (S.tac && S.prof.reg) tab("state");

// ===== src/js/core/start.js
// офлайн: кеш КПК, див. src/sw.js
if ("serviceWorker" in navigator && location.protocol !== "file:")
  window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
}
