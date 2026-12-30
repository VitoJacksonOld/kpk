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
