// ---------- журнал ----------
// один сюжетний квест на фракцію (поки ті самі демо-завдання; справжні — від Реймона)
const STORY = { Вільні: "Q1", Привид: "Q3", "Х.І.М.І.К.": "Q2", Бандити: "Q3", Долг: "Q3", Воля: "Q2", МСОП: "Q1" };
let nKey = "",
  jKey = "",
  jSel = null,
  nCat = "all",
  nSel = null,
  jOpen = false,
  nOpen = false;
$("jItems").onclick = e => {
  const b = e.target.closest("[data-q]");
  if (b) {
    jSel = b.dataset.q;
    jOpen = true;
    drawJ();
  }
};
$("jDet").onclick = e => {
  if (e.target.closest(".back")) {
    jOpen = false;
    drawJ();
  }
};
function drawJ() {
  const ids = Object.keys(S.quests).filter(id => id === STORY[S.faction]);
  $("jItems").innerHTML =
    ids
      .map(id => {
        const q = QUESTS[id],
          st = S.quests[id];
        return `<button class="item ${id === jSel ? "sel" : ""} ${st.done ? "ok" : ""}" data-q="${id}"><span class="ic"><b>${st.done ? "✓" : "!"}</b></span><span><div class="tt">${q.n}</div><div class="ss">${q.who} · ${st.done ? "виконано" : `етап ${st.step + 1}/${q.steps.length}`}</div></span></button>`;
      })
      .join("") || `<div class="note">Сюжетне завдання твоєї фракції ще не отримано. Його видасть NPC або лідер — QR-кодом.</div>`;
  const q = QUESTS[jSel],
    st = S.quests[jSel];
  const key = [jOpen, jSel, st && st.step, st && st.done].join("|");
  if (key === jKey && jOpen) return;
  jKey = key;
  $("jList").hidden = jOpen && !!q;
  $("jDet").hidden = !(jOpen && q);
  if (jOpen && q)
    $("jDet").innerHTML =
      `<div class="hero"><h2>${q.n}</h2><div class="sub">${q.who} · <em>${st.done ? "виконано" : "відстежується"}</em></div></div>
    <div class="pad"><div class="lbl" style="margin-top:0">Завдання:</div><ul class="steps">${q.steps.map((t, i) => (i < st.step || st.done ? `<li><span class="m">✓</span>${t}</li>` : i === st.step ? `<li class="cur"><span class="m">◉</span>${t}</li>` : "")).join("")}</ul>
    ${!st.done && st.step === q.steps.length - 1 ? `<div class="card" style="border-left-color:var(--or)"><div class="row" style="align-items:center"><div style="flex:1"><b style="font:500 15px Oswald,sans-serif;color:var(--or2)">Готово до здачі</b><div class="note">Здавати: ${TRADERS[q.to]}</div></div><button class="btn am" id="handBtn">Здати завдання</button></div><div class="idq" id="handBox" style="border:0;padding:10px 0 0;background:none" hidden><div id="handQr"></div><div class="note">Покажи цей QR торговцю. Він натисне «Видати нагороду» і покаже тобі QR нагороди — відскануй його кнопкою «Сканувати» в Профілі.</div></div></div>` : ""}
    <div class="lbl">Опис:</div><div class="desc">${q.d}</div><span class="reward">Нагорода: ${q.reward} ₴${q.items.length ? " + " + q.items.join(", ") : ""}</span></div><div class="backbar"><button class="btn back">← До завдань</button></div>`;
  const hb = $("handBtn");
  if (hb)
    hb.onclick = () => {
      $("handBox").hidden = false;
      qrInto($("handQr"), mk("HAND", `${MY_ID}.${jSel}.${csName()}`));
    };
}
