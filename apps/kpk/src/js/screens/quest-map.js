// ---- відстеження: лише одне завдання й лише те, яке гравець обрав сам (S.trk) ----
// у списку: «Відстежувати» веде на мапу до пульсуючої мітки, повторний дотик знімає відстеження
const trkBtn = (id, trk) =>
  `<button type="button" class="jtr" data-trk="${id}" aria-pressed="${id === trk}">${id === trk ? "Відстежується" : "Відстежувати"}</button>`;
const trkBig = (id, trk) =>
  `<button class="btn am" type="button" data-trk="${id}">${id !== trk ? "Відстежувати" : taskPt(id) ? "Показати на мапі" : "Відстежується"}</button>`;
function trkTap(id) {
  if (trackedQuest() !== id) return questMap(id);
  S.trk = "";
  jKey = "";
  save();
  draw();
  drawJ();
}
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
