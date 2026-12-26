// ---------- оформлення й повний екран ----------
$("thGrid").onclick = e => {
  const b = e.target.closest("[data-th]");
  if (!b) return;
  if (!themesFor().some(t => t.id === b.dataset.th)) return;
  S.theme = b.dataset.th;
  save();
  draw();
};
const fsOn = () =>
  !!(
    document.fullscreenElement ||
    navigator.standalone ||
    matchMedia("(display-mode: fullscreen)").matches ||
    matchMedia("(display-mode: standalone)").matches
  );
const goFs = () => {
  try {
    if (!fsOn() && document.fullscreenEnabled) document.documentElement.requestFullscreen({ navigationUI: "hide" }).catch(() => {});
  } catch (e) {}
};
$("fsBtn").onclick = $("fsTop").onclick = () => {
  if (document.fullscreenElement) document.exitFullscreen();
  else goFs();
};
$("fsBtn").hidden = $("fsTop").hidden =
  !document.fullscreenEnabled || matchMedia("(display-mode: fullscreen)").matches || matchMedia("(display-mode: standalone)").matches;
if (localStorage.getItem("kpk-fs") !== "off")
  document.addEventListener(
    "click",
    function once() {
      document.removeEventListener("click", once);
      goFs();
    },
    { once: true },
  );
$("simpleBtn").onclick = () => {
  S.simple = !S.simple;
  save();
  draw();
};
const fsDraw = () => $("fsTop").classList.toggle("on", !!document.fullscreenElement);
document.addEventListener("fullscreenchange", fsDraw);
fsDraw();
