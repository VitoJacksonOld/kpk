// ---------- рейтинг ----------
// КПК сам тихо відправляє свої показники в таблицю, коли є інтернет, і забирає топ-20.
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
let lbBusy = false,
  lbMan = false; // натиснули «Оновити», поки йде тиха синхронізація
async function lbSync(manual) {
  const say = t => {
    if (manual || lbMan) $("rateNote").textContent = t;
  };
  if (!navigator.onLine) return say("Немає інтернету — рейтинг оновиться, щойно з'явиться зв'язок.");
  if (S.sim && !manual) return;
  if (manual) lbMan = true;
  say("Оновлюю…");
  if (lbBusy) return;
  lbBusy = true;
  const sim = S.sim;
  let bad = "";
  try {
    // у симуляторі рейтинг лише показуємо: вигадані показники в таблицю не йдуть
    if (!sim) {
      const r = playerRec();
      r.sig = await hmac16(GAME_KEY, r.id + "|" + JSON.stringify(r.d));
      try {
        const w = await tblAsk(TABLE_URL, { method: "POST", body: JSON.stringify({ records: [r] }) });
        if (!w.ok) bad = w.error || "таблиця відмовила";
        else if (w.bad) bad = "ключ гри в КПК і в скрипті не збігається";
      } catch {
        bad = "таблиця не відповіла";
      }
    }
    const res = await tblAsk(`${TABLE_URL}?top=20&game=${encodeURIComponent(GAME)}` + (sim ? "" : `&id=${MY_ID}`));
    if (!res.ok) throw new Error(res.error || "таблиця відмовила");
    if (!sim && !S.sim && Array.isArray(res.cmds) && res.cmds.length) await cmdPull(res.cmds, GAME_KEY, GAME);
    if (S.sim === sim) {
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
    lbBusy = lbMan = false;
  }
}
async function cmdPull(list, key, game) {
  const done = [];
  for (const raw of list.slice(0, 10)) {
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
  if (done.length) {
    try {
      const sg = await hmac16(key, "ack:" + game + ":" + MY_ID + "|" + JSON.stringify(done));
      await tblAsk(TABLE_URL, { method: "POST", body: JSON.stringify({ ack: { game, pid: MY_ID, raws: done }, sig: sg }) });
    } catch {}
  }
}
setInterval(() => {
  if (S.dead) lbSync();
}, 30000);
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
      `<div class="note">${inShow ? "Показова версія: зв'язку з таблицею немає. Рейтинг працює у справжньому КПК." : S.sim ? "Увімкнено симулятор. Натисни «Оновити», щоб побачити рейтинг." : "Рейтинг з'явиться, коли телефон знайде інтернет."}</div>`,
  );
  if (lb.demo) $("rateNote").textContent = "Це приклад. Справжні гравці з'являться, коли КПК працюватиме на твоєму сайті.";
}
$("rateNow").onclick = () => lbSync(true);
addEventListener("online", () => lbSync());
setInterval(() => lbSync(), 120000);
setTimeout(() => lbSync(), 3000);
