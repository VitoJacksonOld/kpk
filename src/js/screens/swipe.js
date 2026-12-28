// ---------- свайпи між екранами ----------
// вліво — наступний екран, вправо — попередній; у підекранах і деталях свайп вправо = «Назад»
{
  let sx = 0,
    sy = 0,
    st = 0,
    on = false,
    mapDir = 0;
  const navs = TABS; // разом із «Гра» та «Торг», якщо вони є
  const NOSWIPE =
    "#mapSvg, .awv, .mapwrap, .mapbar, #dkhit, .layers, input, textarea, select, .dead, .sale, .kask, .goods, .backbar, .skin #v-state:not(.tac) #char, #ntB, .shee";
  const scr = $("scr");
  const goBack = () => {
    if (cur === "journal" && jOpen) {
      jOpen = false;
      drawJ();
      return true;
    }
    if (cur === "notes" && nOpen) {
      nOpen = false;
      drawN();
      return true;
    }
    if (cur === "profedit") {
      tab(document.querySelector("#v-profedit .backbar [data-go]").dataset.go, -1);
      return true;
    }
    if (PARENT[cur]) {
      tab(PARENT[cur], -1);
      return true;
    }
    return false;
  };
  scr.addEventListener(
    "touchstart",
    e => {
      const t = e.touches[0],
        r = scr.getBoundingClientRect();
      // мапа: видно всю ширину — гортається свайпом; наближена — палець рухає мапу, а гортає лише тоді, коли вона вже вперлась у край
      mapDir = 0;
      if (cur === "map" && !mEd && !mPick && !mRul && !e.target.closest(".msheet, #mkBar")) {
        const pd = mv.w < 990 ? mv.w * 0.12 : 0,
          all = (mv.w >= 990 && !mr) || !!e.target.closest(".mapbar");
        mapDir = all ? 3 : mr ? 0 : (mv.x <= 1 - pd ? 1 : 0) + (mv.x + mv.w >= 999 + pd ? 2 : 0);
      }
      const edge = mapDir > 0;
      const inTr = cur === "trade" && !!e.target.closest("#v-trade") && e.target !== document.activeElement; // у торговця гортати можна з будь-якого місця, навіть із плиток товарів
      on = e.touches.length === 1 && (edge || inTr || !e.target.closest(NOSWIPE)) && t.clientX - r.left > 18 && r.right - t.clientX > 18;
      sx = t.clientX;
      sy = t.clientY;
      st = Date.now();
    },
    { passive: true },
  );
  scr.addEventListener(
    "touchend",
    e => {
      if (!on) return;
      on = false;
      if (Date.now() - mapHold < 400) return;
      const t = e.changedTouches[0],
        dx = t.clientX - sx,
        dy = t.clientY - sy;
      if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.6 || Date.now() - st > 700 || S.dead) return;
      if (cur === "trade") {
        const q = TRT.indexOf(trCur) + (dx < 0 ? 1 : -1);
        if (q >= 0 && q < TRT.length) {
          document.activeElement?.blur?.();
          return trTab(TRT[q], dx < 0 ? 1 : -1);
        }
      }
      if (cur === "state" && dx > 0) {
        hideHint();
        return tab("card", -1);
      } // особова справа — ліворуч від Профілю
      if (cur === "card") return dx < 0 ? tab("state", 1) : undefined;
      if (cur === "ach") {
        const q = ACT.indexOf(acPg) + (dx < 0 ? 1 : -1);
        if (ACT[q]) return acTab(ACT[q], dx < 0 ? 1 : -1);
      }
      if (cur === "map" && !(mapDir & (dx > 0 ? 1 : 2))) return;
      if (dx > 0 && goBack()) return;
      const N = navs(),
        top = PARENT[cur] || cur,
        i = N.indexOf(top);
      if (i < 0) return;
      const j = i + (dx < 0 ? 1 : -1);
      if (j < 0 || j >= N.length) return;
      if (N[j] === "trade" && dx < 0) trTab("sell");
      tab(N[j], dx < 0 ? 1 : -1);
      hideHint();
    },
    { passive: true },
  );
}
// одноразова підказка: лише тому, хто вже зареєструвався (на реєстрації гортання немає)
let hintEl = null,
  hintDone = !matchMedia("(pointer:coarse)").matches;
function hideHint() {
  const el = hintEl;
  if (!el) return;
  hintEl = null;
  el.style.opacity = 0;
  setTimeout(() => el.remove(), 450);
  try {
    localStorage.setItem("kpk-swipe-hint", "1");
  } catch {}
}
function showHint() {
  if (hintDone) return;
  hintDone = true;
  try {
    if (localStorage.getItem("kpk-swipe-hint")) return;
  } catch {}
  hintEl = document.createElement("div");
  hintEl.className = "swipehint";
  hintEl.textContent = "← Гортай вбік, щоб перемикати екрани →";
  $("scr").appendChild(hintEl);
  setTimeout(hideHint, 6000);
}
