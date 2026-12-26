// ---------- профіль ----------
function drawProf() {
  const p = S.prof;
  const im = profImg(p);
  $("cardAva").style.backgroundImage = im ? `url("${im}")` : "";
  $("cardName").textContent = csName();
  $("cardFac").textContent = S.faction;
  $("cardId").textContent = MY_ID;
  {
    const r = [S.leader ? "Лідер фракції" : cmdFac() ? "Заступник лідера" : "", isTr() ? "Торговець" : ""].filter(Boolean).join(" · "),
      t = THEMES.find(x => x.f === S.faction && EMB[x.id]),
      e = $("cardEmb");
    $("cardRole").textContent = r;
    e.hidden = !t;
    if (t && e.dataset.f !== t.id) {
      e.src = EMB[t.id];
      e.dataset.f = t.id;
    }
  }
  const cr = (k, v) => (v ? `<div class="r${v.length < 24 ? " s" : ""}"><small>${k}</small><span>${esc(v)}</span></div>` : ""),
    mn = Math.floor((S.st.aliveTotal || 0) / 60),
    pc = S.lb && S.lb.me && S.lb.me.place;
  const sh = [
    ["journal", Object.values(S.quests).filter(q => q.done).length, "Завдання"],
    ["ach", `${Object.keys(S.ach).length}<i>/${achTotal()}</i>`, "Досягнення"],
    ["notes", noteN(), "Записи"],
    ["rate", myPts().total, pc ? "Рейтинг, #" + pc : "Рейтинг"],
    ["", mn < 60 ? mn + "<i> хв</i>" : Math.floor(mn / 60) + "<i> год</i> " + (mn % 60) + "<i> хв</i>", "Живий у Зоні"],
    ["", S.deaths || 0, "Смерті"],
  ]
    .map(([g, v, t]) =>
      g ? `<button type="button" data-go="${g}"><b>${v}</b><small>${t}</small></button>` : `<div><b>${v}</b><small>${t}</small></div>`,
    )
    .join("");
  if ($("cardSt").dataset.h !== sh) {
    $("cardSt").innerHTML = sh;
    $("cardSt").dataset.h = sh;
  }
  const ab = cr("Спеціалізація", p.spec) + cr("Звідки прийшов у Зону", p.from) + cr("Легенда", p.bio);
  $("cardRows").innerHTML =
    (ab ||
      `<div class="r"><span class="no">Про тебе поки нічого не записано. Додай спеціалізацію й легенду, їх побачать під час перевірки.</span></div>`) +
    cr("Де відродишся", S.faction === "Вільні" ? "На будь-якій базі, крім МСОП і Бандитів" : "База " + reviveWhere());
  avGrid(
    $("pfAvs"),
    () => (S.prof.avatar && !S.prof.photo ? S.prof.avatar : ""),
    id => {
      S.prof.avatar = id;
      S.prof.photo = "";
      save();
      draw();
    },
  );
  $("bnav").hidden = !p.reg;
  if (!p.reg && cur !== "reg") tab("reg");
  $("pfCs").disabled = false;
  $("pfLockNote").textContent = (p.old || []).length
    ? "Попередній позивний лишається поруч у лапках: «" + p.old[p.old.length - 1] + "»."
    : "Якщо змінити позивний, старий лишиться поруч у лапках.";
}
function fillProf() {
  const p = S.prof;
  $("pfCs").value = p.cs;
  $("pfSpec").value = p.spec;
  $("pfFrom").value = p.from;
  $("pfBio").value = p.bio;
  $("pfCnt").textContent = p.bio.length + "/300";
}
$("pfBio").oninput = () => ($("pfCnt").textContent = $("pfBio").value.length + "/300");
$("pfSave").onclick = () => {
  $("pfOk").textContent = $("pfErr").textContent = "";
  const p = S.prof,
    cs = $("pfCs").value.trim().replace(/[|.]/g, "");
  if (cs.length < 2) return ($("pfErr").textContent = "Вкажи позивний (від 2 символів)");
  if (cs !== p.cs) {
    if (p.cs) {
      p.old = (p.old || []).concat(p.cs).slice(-5);
      log("Позивний змінено: «" + p.cs + "» → " + cs);
    }
    p.cs = cs;
    if (S.lb) {
      (S.lb.list || []).forEach(x => {
        if (x.id === MY_ID) x.cs = cs;
      });
      if (S.lb.me) S.lb.me.cs = cs;
    }
    setTimeout(() => lbSync(), 300);
  }
  p.locked = true;
  p.spec = $("pfSpec").value;
  p.from = $("pfFrom").value.trim();
  p.bio = $("pfBio").value.trim();
  log("Профіль оновлено");
  save();
  fillProf();
  draw();
  $("pfOk").textContent = "Збережено";
};
$("photo").onchange = async e => {
  const f = e.target.files[0];
  if (!f) return;
  try {
    const img = await createImageBitmap(f),
      c = document.createElement("canvas"),
      sz = 200,
      k = Math.max(sz / img.width, sz / img.height);
    c.width = c.height = sz;
    c.getContext("2d").drawImage(img, (sz - img.width * k) / 2, (sz - img.height * k) / 2, img.width * k, img.height * k);
    S.prof.photo = c.toDataURL("image/jpeg", 0.8);
    save();
    draw();
  } catch {
    $("pfErr").textContent = "Не вдалося прочитати фото";
  }
  e.target.value = "";
};
$("photoDel").onclick = () => {
  S.prof.photo = "";
  save();
  draw();
};
const SPECS = [
  "Новачок",
  "Досвідчений сталкер",
  "Майстер",
  "Одинак",
  "Дослідник",
  "Торгаш",
  "Шукач артефактів",
  "Шукач пригод",
  "Доблісний воїн",
  "Корупціонер",
  "Штурмовик",
  "Снайпер",
  "Медик",
  "Провідник",
  "Барига",
];
$("regFac").innerHTML = FACS.map(x => `<option>${x}</option>`).join("");
$("regFac").value = S.faction || "Вільні";
["regSpec", "pfSpec"].forEach(id => {
  $(id).innerHTML = '<option value="">—</option>' + SPECS.map(x => `<option>${x}</option>`).join("");
});
fillProf();
