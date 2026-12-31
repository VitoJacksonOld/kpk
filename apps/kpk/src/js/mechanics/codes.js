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
