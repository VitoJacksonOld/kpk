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
