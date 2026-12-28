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
