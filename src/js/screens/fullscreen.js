// ---------- на весь екран ----------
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
$("fsTop").onclick = () => fsToggle();
$("fsTop").hidden = matchMedia("(display-mode: fullscreen)").matches || matchMedia("(display-mode: standalone)").matches;
if (localStorage.getItem("kpk-fs") !== "off")
  document.addEventListener(
    "click",
    function once() {
      document.removeEventListener("click", once);
      goFs();
    },
    { once: true },
  );
function fsFull() {
  return !!document.fullscreenElement;
}
const fsDraw = () => $("fsTop").classList.toggle("on", fsFull());
document.addEventListener("fullscreenchange", fsDraw);
fsDraw();

async function fsToggle() {
  if (document.fullscreenElement) return document.exitFullscreen();
  try {
    if (!document.fullscreenEnabled) throw 0;
    await document.documentElement.requestFullscreen({ navigationUI: "hide" });
  } catch {
    fsDenied();
  }
}
function fsDenied() {
  alert("Цей браузер не дає розгорнути КПК на весь екран. На Android відкрий його в Chrome.");
}
