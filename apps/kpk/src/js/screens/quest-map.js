// ---- завдання: одразу на мапу ----
function questMap(id) {
  S.trk = id;
  jKey = "";
  save();
  if (isOrd(id)) delete S.orders[id].nw;
  const p = taskPt(id);
  draw();
  drawJ();
  if (!p && isOrd(id)) return; // лідер не вказав місця: завдання видно на головному екрані
  if (!p) return alert("Для цього завдання точки на мапі поки немає. Воно відстежується на головному екрані.");
  layers.quest = 1;
  document.querySelector('#layers [data-l="quest"]').classList.add("on");
  mapGo(p[0], p[1]);
  mCur = null;
  mSel = "q:" + id;
  drawMap(true);
}
