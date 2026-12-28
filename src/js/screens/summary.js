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
