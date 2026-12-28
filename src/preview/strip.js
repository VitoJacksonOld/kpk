/* Лише для проби: показовий гравець і перемикач станів. У робочому КПК цього немає. */
if (window.__kpk) {
  const K = window.__kpk, q = i => document.getElementById(i);
  /* показові події, щоб екран історії не був порожній */
  const ev = [["hp", "14:12", "Армійська аптечка", 42, "MED75"], ["rad", "14:05", "Горілка", -9, "VODKA"], ["hp", "13:58", "Аномалія (середня)", -35, ""], ["hp", "13:57", "Висока доза радіації", -4, ""], ["rad", "13:52", "Радіоактивна пляма", 21, ""], ["hp", "13:40", "Псі-удар контролера", -27, ""], ["hp", "13:21", "Лікування на базі", 10, ""]].map(([k, t, x, d, ic]) => ({ k, t, x, d, ic }));
  /* показова хронологія */
  const lg = ["14:12 Армійська аптечка: здоров'я +42 %", "13:58 Аномалія (середня): −35 %", "13:40 Псі-удар контролера: −27 %", "13:05 Нове завдання: Заміри фону"];
  let SK = "JACK"; /* костюм, який показує проба */
  const base = () => { K.S.prof.reg = true; q("bnav").hidden = false; return Object.assign(K.S, { dead: false, zombie: false, hp: 82, rad: 12, bal: 1540, place: "clear", emiStart: 0, anabioN: 0, trader: false, leader: "", faction: "Вільні", suit: { k: "STALK", dur: 71 }, ev: [...ev], log: [...lg], tac: 0, quests: { Q1: { step: 1, done: false, at: "12:40" }, Q2: { step: 0, done: false, at: "13:05" }, Q3: { step: 2, done: true, at: "11:20" } }, trk: "Q1", notes: { N01: { at: "13:30", read: true }, N02: { at: "13:44", read: false } }, ntf: demoN(), suit: { k: SK, dur: 71 }, lb: demoR(), kasa: { Бандити: { bal: 4200, init: 1, h: [{ a: -300, w: "Нагорода: Крук", t: "13:20" }, { a: 500, w: "Внесок: Циган", t: "12:50" }, { a: 4000, w: "Початкова сума від організатора", t: "10:00" }] } } }); };
  /* точки завдань на мапі показові: справжніх ще немає */
  Object.assign(K.MAP.qpts, { Q1: [[420, 620, "Старий пост"], [560, 760, "Міст"], [640, 900, "База Волі"]], Q2: [[300, 980, "Точка А"], [380, 1060, "Точка Б"], [460, 1000, "Точка В"]] });
  const demoN = () => [["d1", "14:20", "Наказ від Лис", "notes", "ord"], ["d2", "14:12", "Отримано 300 ₴ від Шуруп", "money", "money"], ["d3", "13:05", "Нове завдання: Заміри фону", "journal", "quest"]].map(([id, t, x, go, k]) => ({ id, t, x, go, k, nw: 1 }));
  const demoR = () => { const L = [["Крук", "Бандити", 2140], ["Мельник", "Долг", 1985], ["Гонта", "Воля", 1910], ["Професор", "Х.І.М.І.К.", 1760], ["Тінь", "Привид", 1695], ["Бурлака", "Вільні", 1580], ["Сержант", "МСОП", 1525], ["Лис", "Воля", 1490], ["Скіф", "Долг", 1405], ["Мавка", "Х.І.М.І.К.", 1350], ["Циган", "Бандити", 1290], ["Вартовий", "МСОП", 1215], ["Їжак", "Воля", 1130], ["Коваль", "Вільні", 1060], ["Сич", "Привид", 985], ["Шуруп", "Вільні", 890], ["Байрак", "Долг", 760], ["Хорт", "Вільні", 645], ["Яструб", "МСОП", 520], ["Дим", "Бандити", 410]]; return { list: L.map(([cs, fac, pts], i) => ({ id: "DEMO" + i, cs, fac, pts })), total: 42, me: { place: 27, cs: K.S.prof.cs, fac: K.S.faction, pts: 140 }, at: "14:05", demo: 1 }; };
  const SUITS = [["Костюм 1", "JACK"], ["Костюм 2", "STALK"], ["Костюм 3", "SCI"], ["Костюм 4", "MIL"], ["Костюм 5", "EXO"]];
  const st = {
    "Звичайний": base,
    "Поранений": () => { base(); Object.assign(K.S, { hp: 18, rad: 64, place: "anomMid" }); },
    "Викид": () => { base(); Object.assign(K.S, { anabioN: 1, emiStart: K.S.t - K.pre - 90 }); },
    "Лідер Бандитів": () => { base(); Object.assign(K.S, { faction: "Бандити", leader: "Бандити" }); K.S.notes.N03 = { at: "14:02", read: false, by: "Лис" }; K.S.squadF = "Бандити"; K.S.squad = [["CRK22", "Крук"], ["CGN33", "Циган"], ["DYM44", "Дим"]].map(([id, cs]) => ({ id, cs, at: "11:30", u: 1 })); K.S.ordOut = [{ t: "Перевірити склад біля вагонів", at: "13:40", n: "DEMO1", rw: 500 }]; },
    "Торговець": () => { base(); K.S.trader = true; },
  };
  /* смужка показує те, що справді стоїть у гравця */
  const mark = (g, t) => bar.querySelectorAll(`[data-g=${g}]`).forEach(b => b.setAttribute("aria-pressed", b.textContent === t));
  const sync = () => { mark("f", K.S.faction); mark("k", (SUITS.find(x => x[1] === (K.S.suit || {}).k) || [])[0]); };
  const bar = q("probe"), press = (b, g) => bar.querySelectorAll(`[data-g=${g}]`).forEach(x => x.setAttribute("aria-pressed", x === b));
  const add = (t, g, fn) => { const b = document.createElement("button"); b.type = "button"; b.textContent = t; b.dataset.g = g; b.onclick = () => { press(b, g); fn(); }; bar.append(b); return b; };
  const btn = Object.entries(st).map(([n, f]) => add(n, "s", () => { f(); K.flip(false); K.draw(); K.tab("state"); sync(); }));
  add("Реєстрація", "s", () => { K.S.prof = { ...K.S.prof, reg: false }; q("bnav").hidden = true; q("v-reg").dataset.st = 1; K.tab("reg"); });
  bar.append(document.createElement("i"));
  for (const [n, k] of SUITS) add(n, "k", () => { SK = k; K.S.suit = { k, dur: 71 }; K.draw(); });
  bar.append(document.createElement("i"));
  for (const f of ["Вільні", "Привид", "Х.І.М.І.К.", "Бандити", "Долг", "Воля", "МСОП"]) add(f, "f", () => { K.S.faction = f; if (K.S.leader && K.S.leader !== f) K.S.leader = ""; K.draw(); });
  bar.append(document.createElement("i"));
  add("Сповіщення", "n", () => { bar.querySelectorAll("[data-g=n]").forEach(b => b.setAttribute("aria-pressed", false)); K.log("Наказ від Лис"); });
  btn[0].click();
  /* пошук маячків на прикладі: справжній Bluetooth тут закритий */
  let dT = 0, h0 = 0, dA = 0;
  const KEY = "A|2|7", brg = 230, stop = () => { clearInterval(dT); dT = 0; K.demo(0); };
  const run = () => {
    K.demo(1); K.tab("find"); clearInterval(dT); h0 = 40; dA = 0;
    dT = setInterval(() => {
      if (K.cur !== "find") return stop();
      dA += 0.15;
      if (!K.compLive || K.fake) { K.fake = 1; const b = K.fb(KEY), d = b && b.brg != null ? ((((b.brg - h0) % 360) + 540) % 360) - 180 : 0; h0 += b && b.brg != null ? d * 0.03 : 2.6; K.comp(h0); }
      const r = -64 + 9 * Math.cos(((K.head - brg) * Math.PI) / 180) + (Math.random() - 0.5) * 3 + Math.min(18, Math.max(0, dA - 25) * 0.8);
      K.fIn(["A", "2", "7", r.toFixed(0)]);
    }, 150);
  };
  if (!K.bt()) {
    const b = document.createElement("button");
    b.type = "button"; b.className = "btn"; b.id = "fDemoB"; b.textContent = "Показати на прикладі";
    b.onclick = () => { if (dT) { stop(); b.textContent = "Показати на прикладі"; K.tab("find"); } else { run(); b.textContent = "Зупинити приклад"; } };
    q("fConn").before(b);
    document.addEventListener("click", () => setTimeout(() => { if (!dT) b.textContent = "Показати на прикладі"; }, 300));
  }
  add("Маячок (приклад)", "n", () => { bar.querySelectorAll("[data-g=n]").forEach(x => x.setAttribute("aria-pressed", false)); run(); q("fDemoB") && (q("fDemoB").textContent = "Зупинити приклад"); });
}
