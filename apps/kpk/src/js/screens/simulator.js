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
