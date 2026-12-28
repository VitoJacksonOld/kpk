// ---------- зручне керування: сповіщення, модулі, переворот блока, тактичний режим, звуки кнопок ----------
function mapOn() {
  return cur === "map" || (cur === "state" && !!S.tac);
}
// мапа одна: у тактичному режимі вона переїжджає в Профіль, на вкладці «Мапа» повертається назад
function tacPlace() {
  const w = document.querySelector(".mapwrap"),
    home = $("v-map"),
    box = $("tacMap"),
    on = cur === "state" && !!S.tac;
  $("v-state").classList.toggle("tac", !!S.tac);
  $("tacBtn").classList.toggle("on", !!S.tac);
  $("tacBtn").setAttribute("aria-label", S.tac ? "Звичайний екран" : "Тактичний режим");
  if (on && w.parentElement !== box) box.append(w);
  if (!on && w.parentElement !== home) home.prepend(w);
  if (cur === "more" || cur === "set") stSync();
}
function tacSet(v) {
  S.tac = v ? 1 : 0;
  save();
  tab("state");
}
$("tacBtn").onclick = () => tacSet(!S.tac);
