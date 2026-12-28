// ---- завдання: одразу на мапу ----
function questMap(id) {
  S.trk = id;
  jKey = "";
  save();
  const st = S.quests[id],
    P = MAP.qpts[id] || [],
    p = P[Math.min(st.step, P.length - 1)];
  draw();
  drawJ();
  if (!p) return alert("Для цього завдання точки на мапі поки немає. Воно відстежується на головному екрані.");
  layers.quest = 1;
  document.querySelector('#layers [data-l="quest"]').classList.add("on");
  mapGo(p[0], p[1]);
  mCur = null;
  mSel = "q:" + id;
  drawMap(true);
}
