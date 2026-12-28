// ---- вигляд за фракцією й плитка архіву ----
S.marks && S.marks.forEach(m => MK[m.t] || (m.t = "point")); // мітки виду, якого вже немає
let facKey = "";
function facLook() {
  const all = nAll(),
    nw = all.filter(id => !S.notes[id].read).length,
    last = all.find(id => !S.notes[id].read) || all[0],
    k = [cur === "reg", S.faction, S.prof.cs, S.prof.avatar, (S.prof.photo || "").length, all.length, nw, last].join("|");
  if (k === facKey) return;
  facKey = k;
  document.body.dataset.f = (cur === "reg" && $("regFac").value) || S.faction || "Вільні";
  $("mdFace").src = S.prof.photo || "img/avatars/" + (S.prof.avatar || "a1") + ".webp";
  $("mdName").textContent = S.prof.cs || "Без позивного";
  $("mdFac").textContent = S.faction || "Вільні";
  // на корпусі — позивний, у МСОП замість нього службовий ID
  const cs = S.faction === "МСОП" ? "ID " + MY_ID : (S.prof.cs || "").trim();
  $("frN").style.setProperty("--fit", Math.min(1, 10 / (cs.length || 1)).toFixed(2));
  if (S.faction === "Бандити") $("frN").innerHTML = scratch(cs);
  else $("frN").textContent = cs;
  $("ntN").textContent = last ? NOTES[last].n : "Поки порожньо";
  $("ntS").textContent = last
    ? nPl(all.length, "запис", "записи", "записів") + (nw ? ` · ${nPl(nw, "новий", "нові", "нових")}` : "")
    : "Скануй знайдені QR";
  $("nTile").classList.toggle("nw", !!nw);
}
