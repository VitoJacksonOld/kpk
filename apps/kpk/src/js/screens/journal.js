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
  const tr = e.target.closest("[data-trk]");
  if (tr) return questMap(tr.dataset.trk);
  const b = e.target.closest("[data-q]");
  if (b && isOrd(b.dataset.q)) return ordOpen(b.dataset.q);
  if (b) {
    jSel = b.dataset.q;
    jOpen = true;
    drawJ();
  }
};
$("jDet").onclick = e => {
  const tr = e.target.closest("[data-trk]");
  if (tr) return questMap(tr.dataset.trk);
  if (ordClick(e)) return;
  if (e.target.closest(".back")) {
    jOpen = false;
    drawJ();
  }
};
function drawJ() {
  const ids = Object.keys(S.quests)
      .filter(id => QUESTS[id])
      .sort((a, b) => S.quests[a].done - S.quests[b].done),
    trk = trackedQuest();
  put(
    "jItems",
    [...ordAll().filter(id => !S.orders[id].done), ...ids, ...ordAll().filter(id => S.orders[id].done)]
      .map(id => {
        if (isOrd(id)) {
          const o = S.orders[id];
          return `<div class="jrow${id === trk ? " tr" : ""}"><button class="item ${o.done ? "ok" : ""}" data-q="${id}"><span class="ic"><b>${o.done ? "✓" : "!"}</b></span><span><div class="tt">${ordName(o)}</div><div class="ss">${o.nw ? "Нове · " : ""}${o.done ? "Від лідера: " + esc(o.by) + " · виконано" : ordInfo(o)}</div></span></button>${o.done ? "" : `<button type="button" class="jtr" data-trk="${id}" aria-pressed="${id === trk}">${o.x === undefined ? "Стежити" : "На мапі"}</button>`}</div>`;
        }
        const q = QUESTS[id],
          st = S.quests[id];
        return `<div class="jrow${id === trk ? " tr" : ""}"><button class="item ${st.done ? "ok" : ""}" data-q="${id}"><span class="ic"><b>${st.done ? "✓" : "!"}</b></span><span><div class="tt">${q.n}</div><div class="ss">${q.who} · ${st.done ? "виконано" : `етап ${st.step + 1}/${q.steps.length}`}</div></span></button>${st.done ? "" : `<button type="button" class="jtr" data-trk="${id}" aria-pressed="${id === trk}">На мапі</button>`}</div>`;
      })
      .join("") || `<div class="note">Завдань ще немає. Їх дає лідер фракції або NPC.</div>`,
  );
  const od = isOrd(jSel) && ordMine(jSel) && S.orders[jSel],
    q = od || QUESTS[jSel],
    st = od || S.quests[jSel];
  const key = [jOpen, jSel, trk, st && st.step, st && st.done].join("|");
  if (key === jKey && jOpen) return;
  jKey = key;
  $("jList").hidden = jOpen && !!q;
  $("jDet").hidden = !(jOpen && q);
  if (jOpen && od) $("jDet").innerHTML = ordHtml(jSel, trk);
  else if (jOpen && q)
    $("jDet").innerHTML =
      `<div class="hero"><h2>${q.n}</h2><div class="sub">${q.who} · <em>${st.done ? "виконано" : jSel === trk ? "відстежується" : "у списку"}</em></div></div>
    <div class="pad"><div class="lbl" style="margin-top:0">Завдання:</div><ul class="steps">${q.steps.map((t, i) => (i < st.step || st.done ? `<li><span class="m">✓</span>${t}</li>` : i === st.step ? `<li class="cur"><span class="m">◉</span>${t}</li>` : "")).join("")}</ul>
    ${!st.done && st.step === q.steps.length - 1 ? `<div class="card" style="border-left-color:var(--or)"><div class="row" style="align-items:center"><div style="flex:1"><b style="font:500 15px var(--fh, Oswald),sans-serif;color:var(--or2)">Готово до здачі</b><div class="note">Здавати: ${TRADERS[q.to]}</div></div><button class="btn am" id="handBtn">Здати завдання</button></div><div class="idq" id="handBox" style="border:0;padding:10px 0 0;background:none" hidden><div id="handQr"></div><div class="note">Покажи цей QR торговцю. Він натисне «Видати нагороду» і покаже тобі QR нагороди — відскануй його кнопкою «Сканувати» в Профілі.</div></div></div>` : ""}
    <div class="lbl">Опис:</div><div class="desc">${q.d}</div><span class="reward">Нагорода: ${q.reward} ₴${q.items.length ? " + " + q.items.join(", ") : ""}</span></div><div class="backbar"><button class="btn back">← До завдань</button>${st.done ? "" : `<button class="btn am" type="button" data-trk="${jSel}">Показати на мапі</button>`}</div>`;
  const hb = $("handBtn");
  if (hb)
    hb.onclick = () => {
      $("handBox").hidden = false;
      qrInto($("handQr"), mk("HAND", `${MY_ID}.${jSel}.${csName()}`));
    };
}
