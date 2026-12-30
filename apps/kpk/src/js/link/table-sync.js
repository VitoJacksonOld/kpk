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
  if (!navigator.onLine || S.sim || nsBusy || lbBusy) return;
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
addEventListener("online", () => netSync());
setInterval(() => netSync(), 120000);
setInterval(() => S.dead && netSync(), 30000);
setTimeout(() => netSync(), 3000);
