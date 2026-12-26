// ---- реєстрація при першому вході ----
let regAv = "a1";
const regDraw = () =>
  avGrid(
    $("regAvs"),
    () => regAv,
    id => {
      regAv = id;
    },
  );
regDraw();
$("regBio").oninput = () => ($("regCnt").textContent = $("regBio").value.length + "/300");
$("regGo").onclick = () => {
  const cs = $("regCs").value.trim().replace(/[|.]/g, ""),
    from = "";
  if (!packLoaded) return ($("regErr").textContent = "Спершу завантаж матеріали гри (потрібен інтернет)");
  if (cs.length < 2) return ($("regErr").textContent = "Вкажи позивний (від 2 символів)");
  const p = S.prof;
  p.cs = cs;
  p.from = from;
  p.spec = $("regSpec").value;
  p.bio = $("regBio").value.trim();
  p.avatar = regAv;
  p.photo = "";
  p.locked = true;
  p.reg = true;
  if (FACS.includes($("regFac").value)) {
    S.faction = $("regFac").value;
    findTone();
  }
  log("Реєстрація завершена");
  save();
  fillProf();
  draw();
  tab("state");
};
