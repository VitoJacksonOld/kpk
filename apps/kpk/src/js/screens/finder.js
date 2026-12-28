// ---------- пошук маячків (лише організатор) ----------
// Датчик міряє тільки силу сигналу. Напрямок рахує КПК: датчик на грудях, організатор обертається,
// тіло заступає сигнал ззаду, тож найсильніший він там, де маячок попереду. Сила за 12 секторами → хвиля з одним піком → стрілка.
const FW = 45000;
let fB = {},
  fSel = null,
  fPin = false,
  fRaf = 0,
  fTm = 0,
  fShow = 0;
const fName = k => {
  const [t, l, n] = k.split("|");
  return t === "B" ? "База: " + (SENS_FAC[l - 1] || "?") + " · №" + n : (BKIND[t] || "Маячок") + " · №" + n;
};
function fOn() {
  return !!(sensDev && sensDev.gatt && sensDev.gatt.connected);
}
const fComp = () => Date.now() - compAt < 3000;
function fIn(p) {
  const now = Date.now();
  if (p.length !== 4 || !BKIND[p[0]]) return;
  const k = p.slice(0, 3).join("|"),
    r = +p[3];
  if (!isFinite(r)) return;
  const b = (fB[k] = fB[k] || { s: [], a: [], brg: null });
  b.r = r;
  b.t = now;
  b.s.push([now, r]);
  b.s = b.s.filter(x => now - x[0] < 12000);
  if (fComp()) {
    b.a.push([now, compT, r]);
    b.a = b.a.filter(x => now - x[0] < FW);
    fCalc(b, now);
  }
  if (!fPin && (!fSel || !fB[fSel] || now - fB[fSel].t > 4000)) fSel = k;
  fDraw();
}
function fBins(b) {
  const m = Array.from({ length: 12 }, () => []);
  b.a.forEach(x => m[Math.floor(((x[1] + 15) % 360) / 30) % 12].push(x));
  return m.map(l => (l.length ? l.reduce((q, x) => q + x[2], 0) / l.length : null));
}
function fCalc(b, now) {
  const m = fBins(b),
    I = m.map((v, i) => (v === null ? -1 : i)).filter(i => i >= 0);
  b.cov = I.length;
  if (I.length < 10) return;
  // найменші квадрати: r = a + c·cos θ + d·sin θ
  const M = [
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ];
  I.forEach(i => {
    const t = (i * Math.PI) / 6,
      f = [1, Math.cos(t), Math.sin(t)];
    f.forEach((x, r) => {
      f.forEach((y, c) => (M[r][c] += x * y));
      M[r][3] += x * m[i];
    });
  });
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++)
      if (j !== i) {
        const q = M[j][i] / M[i][i];
        for (let c = i; c < 4; c++) M[j][c] -= q * M[i][c];
      }
  const [a, c, d] = M.map((r, i) => r[3] / r[i]),
    amp = Math.hypot(c, d),
    er = Math.sqrt(
      I.reduce((q, i) => {
        const t = (i * Math.PI) / 6;
        return q + (m[i] - a - c * Math.cos(t) - d * Math.sin(t)) ** 2;
      }, 0) / I.length,
    );
  b.flat = amp < 1.8 || amp < er * 0.9;
  b.brg = b.flat ? null : ((Math.atan2(d, c) * 180) / Math.PI + 360) % 360;
  b.at = now;
  b.r0 = a;
}
function fTrend(b) {
  const now = Date.now(),
    av = (f, t) => {
      const l = b.s.filter(x => now - x[0] >= f && now - x[0] < t);
      return l.length > 1 ? l.reduce((q, x) => q + x[1], 0) / l.length : null;
    },
    a = av(0, 3000),
    o = av(6000, 11000);
  return a === null || o === null ? "" : a - o > 3 ? " Сигнал сильнішає." : o - a > 3 ? " Сигнал слабшає." : "";
}
const fNear = r => (r >= -45 ? "Дуже близько, дивись навколо." : r >= -65 ? "Уже поруч." : "Ще далеко.");
function fDraw() {
  if (cur !== "find") return;
  const now = Date.now(),
    b = fSel && fB[fSel],
    live = b && now - b.t < 5000;
  let t,
    x,
    c = "";
  $("fConn").hidden = !!S.sim || sensWant || !btOk();
  $("fDb").textContent = live ? String(Math.round(b.r)).replace("-", "−") : "—";
  $("fDbU").textContent = live ? "дБм" : "";
  if (S.sim) [t, x] = ["Увімкнено симулятор", "Справжній датчик зараз не читається. Заверши симуляцію."];
  else if (!fOn())
    [t, x] = sensWant
      ? ["З'єднуюсь із датчиком…", ""]
      : btOk()
        ? ["Датчик не під'єднано", "Без датчика КПК не чує маячків."]
        : ["Тут немає Bluetooth", "Маячки чути лише через датчик. Відкрий КПК у Chrome на Android або в Bluefy на iPhone."];
  else if (!live) [t, x] = ["Маячків не чути", "Пройдись територією, доки тут з'явиться сигнал."];
  else if (!fComp())
    [t, x, c] = ["Компас телефона мовчить", fNear(b.r) + fTrend(b) + " Стрілки не буде, йди туди, де сигнал сильніший.", "warn"];
  else if (!b.at)
    [t, x] = [
      `Обернись на місці: ${Math.round(Math.min(10, b.cov || 0) * 10)} %`,
      "Притисни датчик до грудей, телефон тримай перед собою. Повільно, повне коло за 20–30 секунд.",
    ];
  else if (b.flat)
    [t, x, c] = [
      "Напрямок не зрозумілий",
      "Сигнал звідусіль однаковий. " + fNear(b.r) + " Відійди на кілька кроків і обернись ще раз.",
      "warn",
    ];
  else {
    const d = ((((b.brg - compT) % 360) + 540) % 360) - 180,
      q = Math.abs(d);
    t = q < 25 ? "Іди прямо" : q > 150 ? "Маячок позаду" : d > 0 ? "Маячок праворуч" : "Маячок ліворуч";
    c = "good";
    x = fNear(b.r) + fTrend(b) + (now - b.at > 40000 || Math.abs(b.r - b.r0) > 14 ? " Обернись ще раз, щоб уточнити стрілку." : "");
  }
  if ($("fT").textContent !== t) $("fT").textContent = t;
  if ($("fS").textContent !== x) $("fS").textContent = x;
  $("fBox").className = "dst " + c;
  $("fNew").hidden = !(live && b.at);
  const m = live ? fBins(b) : [],
    v = m.filter(q => q !== null),
    lo = Math.min(...v),
    hi = Math.max(...v),
    P = (a, r) => {
      const w = (a * Math.PI) / 180;
      return (Math.sin(w) * r).toFixed(1) + " " + (-Math.cos(w) * r).toFixed(1);
    };
  $("fSec").innerHTML = m
    .map((q, i) => {
      if (q === null) return "";
      const k = hi - lo < 1 ? 0.5 : (q - lo) / (hi - lo),
        r = 70 + 30 * k;
      return `<path d="M${P(i * 30 - 13, 66)}L${P(i * 30 - 13, r)}A${r} ${r} 0 0 1 ${P(i * 30 + 13, r)}L${P(i * 30 + 13, 66)}A66 66 0 0 0 ${P(i * 30 - 13, 66)}Z" fill="#e9e4da" opacity="${(0.25 + 0.6 * k).toFixed(2)}"/>`;
    })
    .join("");
  const L = Object.keys(fB)
      .filter(k => now - fB[k].t < 60000)
      .sort((a, z) => fB[z].t - fB[a].t)
      .slice(0, 6),
    h = L.length
      ? '<div class="grp">Почуті маячки</div>' +
        L.map(k => {
          const a = Math.round((now - fB[k].t) / 1000);
          return `<button type="button" class="fli ${k === fSel ? "on" : ""}" data-fk="${esc(k)}"><span>${esc(fName(k))}</span><em>${Math.round(fB[k].r)} дБм${a > 4 ? " · " + a + " с тому" : ""}</em></button>`;
        }).join("")
      : "";
  if ($("fList").innerHTML !== h && !$("fList").matches(":active")) $("fList").innerHTML = h;
}
function fLoop() {
  fRaf = 0;
  if (cur !== "find") return;
  const b = fSel && fB[fSel],
    ok = b && b.brg !== null && Date.now() - b.t < 5000 && fComp();
  $("fRing").setAttribute("transform", `rotate(${(-compT).toFixed(1)})`);
  $("fArr").setAttribute("opacity", ok ? 1 : 0);
  if (ok) {
    const d = ((((b.brg - compT - fShow) % 360) + 540) % 360) - 180;
    fShow = (fShow + d * 0.2) % 360;
    $("fArr").setAttribute("transform", `rotate(${fShow.toFixed(1)})`);
  }
  fRaf = requestAnimationFrame(fLoop);
}
function fStart() {
  fB = {};
  fSel = null;
  fPin = false;
  if (!S.sim) {
    sensNear = 0;
    sensSet("clear");
  }
  compOn();
  clearInterval(fTm);
  fTm = setInterval(fDraw, 500);
  fDraw();
  if (!fRaf) fRaf = requestAnimationFrame(fLoop);
}
$("gFind").addEventListener("click", motOn);
$("fNew").onclick = () => {
  const b = fB[fSel];
  if (b) {
    b.a = [];
    b.at = 0;
    b.cov = 0;
    b.brg = null;
  }
  fDraw();
};
$("fConn").onclick = () => sensConnect();
$("fList").onclick = e => {
  const b = e.target.closest("[data-fk]");
  if (!b) return;
  fSel = b.dataset.fk;
  fPin = true;
  fDraw();
};
