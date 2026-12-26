// ---------- детектор аномалій ----------
const DET_MIN = -95,
  DET_MAX = -25;
function detLevel(r) {
  const T = TH(),
    o = +S.sensOff || 0,
    xs = [DET_MIN, T.aW + o, T.aM + o, T.aN + o, DET_MAX],
    ys = [0, 25, 50, 75, 100];
  if (r <= xs[0]) return 0;
  if (r >= xs[4]) return 100;
  for (let i = 0; i < 4; i++) if (r <= xs[i + 1]) return ys[i] + ((r - xs[i]) / Math.max(1, xs[i + 1] - xs[i])) * 25;
  return 100;
}
function detSet(r, label) {
  const lv = r === null ? 0 : detLevel(r);
  $("dneedle").style.transform = "rotate(" + (-59 + 1.18 * lv).toFixed(1) + "deg)";
  $("dnum").textContent = r === null ? "---" : Math.round(r) + " dBm";
  $("dnum").removeAttribute("textLength");
  if (r !== null && $("dnum").textContent.length > 6) {
    $("dnum").setAttribute("textLength", 300);
    $("dnum").setAttribute("lengthAdjust", "spacingAndGlyphs");
  }
  const on = (S.sim && r !== null) || (sensWant && typeof sensDev !== "undefined" && sensDev && sensDev.gatt && sensDev.gatt.connected);
  $("dlbl").textContent = r === null ? (on ? "СИГНАЛУ НЕМАЄ" : "ДАТЧИК НЕ ПІДКЛЮЧЕНО") : label.toUpperCase();
  $("dlg").style.opacity = on ? 1 : 0;
  $("dly").style.opacity = r !== null ? 1 : 0;
  $("dlr").style.opacity = r !== null && lv >= 50 ? 1 : 0;
}
detSet(null);
function detSt() {
  const on = S.sim || !!(sensDev && sensDev.gatt && sensDev.gatt.connected),
    p = S.place,
    a = p.startsWith("anom"),
    r = p.startsWith("rad");
  const [t, x, c] = !on
    ? ["Датчик не під'єднано", sensWant ? "З'єднуюсь…" : "Увімкни датчик і натисни «Під'єднати датчик».", ""]
    : p === "anomWeak"
      ? ["Аномалія неподалік", "−30 % здоров'я за хвилину. Далі не йди.", "bad"]
      : a
        ? ["Аномалія поруч", "−70 % здоров'я за хвилину. Відходь негайно!", "bad"]
        : r
          ? ["Радіоактивна пляма", "Радіація росте. Виходь із плями.", "warn"]
          : ownBase()
            ? ["Своя база", "Лікування +10 % за хвилину.", "good"]
            : isBase(p)
              ? ["Чужа база", "Тут не відродишся.", "warn"]
              : p === "shelter"
                ? ["Укриття", "", "good"]
                : ["Чисто", "Загроз поруч немає.", "good"];
  if ($("dStT").textContent !== t) $("dStT").textContent = t;
  if ($("dStS").textContent !== x) $("dStS").textContent = x;
  $("dSt").className = "dst " + c;
  $("sConn").classList.toggle("am", !sensWant);
}

// повзунок чутливості + джерело на приладі (зліва МІН = менш чутливо)
const SL0 = 210,
  SL1 = 645;
function knobShow(v) {
  v = Math.max(-35, Math.min(-17, v));
  $("dknob").style.transform = "translateX(" + (SL0 + ((-17 - v) / 18) * (SL1 - SL0)).toFixed(1) + "px)";
  $("dkv").textContent = (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v) + " дБм";
}
(() => {
  const el = $("dkhit"),
    svg = $("dsvg");
  let on = false;
  const at = e => {
    const p = svg.createSVGPoint();
    p.x = e.clientX;
    p.y = e.clientY;
    const q = p.matrixTransform(svg.getScreenCTM().inverse());
    const t = Math.max(0, Math.min(1, (q.x - SL0) / (SL1 - SL0)));
    setSensOff(-17 - t * 18);
  };
  el.addEventListener("pointerdown", e => {
    if (e.pointerType === "touch") return;
    on = true;
    el.setPointerCapture(e.pointerId);
    at(e);
    e.preventDefault();
  });
  el.addEventListener("pointermove", e => {
    if (on && e.pointerType !== "touch") at(e);
  });
  el.addEventListener("pointerup", () => {
    on = false;
  });
  el.addEventListener("pointercancel", () => {
    on = false;
  });
  const tt = e => {
    const t = e.touches[0] || e.changedTouches[0];
    if (t) at(t);
    e.preventDefault();
  };
  el.addEventListener("touchstart", tt, { passive: false });
  el.addEventListener("touchmove", tt, { passive: false });
  knobShow(S.sensOff);
})();
// джерело сигналу — напис на приладі та внизу; порожньо — джерела немає
function svgText(id, t, ch, max) {
  const e = $(id);
  e.removeAttribute("textLength");
  e.textContent = t;
  if (t.length * ch > max) {
    e.setAttribute("textLength", max);
    e.setAttribute("lengthAdjust", "spacingAndGlyphs");
  }
}
function detSrc(t) {
  t = t ? t.toUpperCase() : "ДЖЕРЕЛА НЕМАЄ";
  svgText("dls", t, 17, 420);
  svgText("dsrc", t, 29, 620);
}
