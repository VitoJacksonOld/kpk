let fxT = 0;
function useFx(ic, tx, sub) {
  if (simQuiet || !MED_IMG[ic]) return;
  $("useImg").src = MED_IMG[ic];
  $("useTx").textContent = tx;
  $("useSub").textContent = sub;
  $("useFx").hidden = false;
  clearTimeout(fxT);
  fxT = setTimeout(() => ($("useFx").hidden = true), 1800);
}
// результат скану — вікно поверх будь-якого екрана
function showRes(r) {
  $("resAg").hidden = !!r.msg;
  $("deadRes").textContent = S.dead ? r.e || "" : "";
  if (S.dead && r.e) return;
  const b = $("res");
  $("resBox").hidden = false;
  $("resCd").hidden = !r.cam;
  $("resBox").style.setProperty("--rc", r.e ? "#ff6a55" : "var(--ok)");
  $("resI").textContent = r.e ? "✕" : "✓";
  $("resI").hidden = !!(r.ic && MED_IMG[r.ic]);
  b.textContent = r.e || r.ok;
  if (r.ic && MED_IMG[r.ic]) {
    const im = new Image();
    im.src = MED_IMG[r.ic];
    b.prepend(im);
  }
}
let codeCb = null;
const codeOpen = () => {
  $("resBox").hidden = true;
  $("manual").value = $("codeErr").textContent = "";
  $("codeBox").hidden = false;
  $("manual").focus({ preventScroll: true });
};
$("go").onclick = () => {
  const v = shortOpen($("manual").value),
    f = codeCb || scanIn;
  if (!v) return;
  if (v.e) return ($("codeErr").textContent = v.e);
  camStop();
  f(v);
};
$("manual").addEventListener("keydown", e => {
  if (e.key === "Enter") $("go").click();
});
$("camM").onclick = $("resCd").onclick = codeOpen;
$("codeNo").onclick = () => {
  $("codeBox").hidden = true;
};
$("resOk").onclick = () => {
  $("resBox").hidden = true;
};
$("resAg").onclick = () => {
  $("resBox").hidden = true;
  scanLive(codeCb || (d => scanIn(d)));
};
