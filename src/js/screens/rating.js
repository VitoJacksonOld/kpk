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
let lbBusy = false;
async function lbSync(manual) {
  if (S.sim) {
    if (manual) $("rateNote").textContent = "Увімкнено симулятор: рейтинг не надсилається й не оновлюється.";
    return;
  }
  if (lbBusy) return;
  const url = TABLE_URL,
    key = GAME_KEY,
    game = GAME;
  if (!navigator.onLine) {
    if (manual) $("rateNote").textContent = "Немає інтернету — рейтинг оновиться, щойно з'явиться зв'язок.";
    return;
  }
  lbBusy = true;
  if (manual) $("rateNote").textContent = "Оновлюю…";
  try {
    {
      const r = playerRec();
      r.sig = await hmac16(key, r.id + "|" + JSON.stringify(r.d));
      await fetch(url, { method: "POST", body: JSON.stringify({ records: [r] }) });
    }
    const res = await (await fetch(`${url}?top=20&game=${encodeURIComponent(game)}&id=${MY_ID}`)).json();
    if (res.ok && Array.isArray(res.cmds) && res.cmds.length) await cmdPull(res.cmds, key, game);
    if (res.ok) {
      S.lb = { list: res.list || [], total: res.total || 0, me: res.me || null, at: hhmmNow() };
      $("rateNote").textContent = "";
      save();
      draw();
    }
  } catch {
    if (manual)
      $("rateNote").textContent =
        "Не вдалося зв'язатися з таблицею. У прототипі на claude.ai зв'язок заблоковано — на вашому сайті працюватиме.";
  }
  lbBusy = false;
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
      await fetch(TABLE_URL, { method: "POST", body: JSON.stringify({ ack: { game, pid: MY_ID, raws: done }, sig: sg }) });
    } catch {}
  }
}
setInterval(() => {
  if (S.dead) lbSync();
}, 30000);
const hhmmNow = () => new Date().toLocaleTimeString("uk-UA", { hour: "2-digit", minute: "2-digit" });
function drawRate() {
  const p = myPts(),
    lb = S.lb || { list: [] };
  $("myPts").textContent = p.total;
  const place = lb.me ? lb.me.place : lb.list.findIndex(x => x.id === MY_ID) + 1;
  $("myPlace").textContent = place ? `місце #${place}` + (lb.total ? ` з ${lb.total}` : "") : lb.list.length ? "ще не в рейтингу" : "";
  $("rateSub").textContent = lb.at ? `Топ-20 · оновлено о ${lb.at}` : "Топ-20 · ще не завантажено";
  $("mRate").textContent = `Мої очки: ${p.total}` + (place ? ` · місце #${place}` : "");
  $("rateList").innerHTML =
    lb.list
      .map(
        (x, i) =>
          `<div class="item ${x.id === MY_ID ? "sel" : ""}"><span class="ic"><b>${i + 1}</b></span><span style="flex:1"><div class="tt">${esc(x.cs || x.id)}</div><div class="ss">${esc(x.fac || "")}</div></span><b style="font:500 18px Oswald,sans-serif;color:${x.id === MY_ID ? "var(--or2)" : "var(--fg)"}">${x.pts}</b></div>`,
      )
      .join("") || `<div class="note">Рейтинг з'явиться, коли телефон знайде інтернет.</div>`;
  // я поза топ-20 — показуємо свій рядок окремо під списком
  if (place > lb.list.length && lb.me)
    $("rateList").innerHTML +=
      `<div class="note" style="text-align:center;padding:2px 0">• • •</div><div class="item sel"><span class="ic"><b>${place}</b></span><span style="flex:1"><div class="tt">${esc(lb.me.cs || csName())}</div><div class="ss">${esc(lb.me.fac || S.faction)}</div></span><b style="font:500 18px Oswald,sans-serif;color:var(--or2)">${lb.me.pts}</b></div>`;
}
$("rateNow").onclick = () => lbSync(true);
addEventListener("online", () => lbSync());
setInterval(() => lbSync(), 120000);
setTimeout(() => lbSync(), 3000);
