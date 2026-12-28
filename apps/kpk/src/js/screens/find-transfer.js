// ---------- інформація лідеру: запис з Архіву ----------
// MARS|GIVE|ID~номер фракції~позивний~запис. Приймає лідер цієї фракції або заступник; у рейтинг і досягнення їм не йде.
// Хто лідер, КПК бійця дізнається з прийняття у фракцію або з першого завдання (S.ldId) — тоді запис іде ще й через інтернет.
function ldKnow(id, f) {
  if (!/^[A-Z0-9]{3,8}$/.test(id || "") || id === MY_ID) return;
  S.ldId = id;
  S.ldF = f;
}
function giveTake(id) {
  const [pid, f, cs, nid] = id.split("~"),
    fac = FACS[+f],
    n = NOTES[nid];
  if (!n) return { e: packLoaded ? "Запис пошкоджено" : "Матеріали гри не завантажено. Відкрий Архів і натисни «Завантажити»." };
  if (pid === MY_ID) return { e: "Це твій власний запис. Його сканує лідер" };
  if (!cmdFac()) return { e: "Інформацію може прийняти лише лідер фракції або заступник" };
  if (cmdFac() !== fac) return { e: `Цей гравець не з твоєї фракції (${fac || "невідома"})` };
  sqAdd(pid, cs);
  const had = S.notes[nid],
    who = cs || pid;
  if (!had) {
    S.notes[nid] = { at: hhmm(), read: false, by: who };
    log(`Інформація від ${who}: ${n.n}`);
    mark("notes");
  }
  if (!ldNet) {
    nSel = nid;
    nOpen = true;
    nKey = "";
    S.notes[nid].read = true;
  }
  save();
  draw();
  if (!ldNet) {
    tab("notes");
    drawN();
  }
  return { ok: had ? `«${n.n}» вже є у твоєму архіві` : `«${n.n}»\nПередав: ${who}` };
}
function giveShow(nid) {
  const raw = mk("GIVE", `${MY_ID}~${FACS.indexOf(S.faction)}~${mkCln(S.prof.cs).slice(0, 20)}~${nid}`),
    o = qrShow(
      {
        h: "Інформація для лідера",
        t: NOTES[nid].n,
        n: `Лідер фракції ${S.faction} або заступник відкриває «Фракція» → «Прийняти інформацію». Запис лишиться і в тебе.`,
      },
      [{ raw }],
    );
  if (S.ldId && S.ldF === S.faction) ldSend(raw, [S.ldId], o);
}
// кнопка внизу кожного запису, завжди на видноті; Вільним — пояснення, чому її немає
const giveBtn = () =>
    S.leader || S.faction === "Вільні" ? "" : `<button class="btn am" type="button" id="nGive">Поділитися з лідером</button>`,
  giveNote = () => (S.leader || S.faction !== "Вільні" ? "" : `<p class="note">Щоб ділитися записами з лідером, вступи у фракцію.</p>`);
// ---- лідер: прийняти інформацію ----
const infoIds = () =>
  Object.keys(S.notes)
    .filter(id => S.notes[id].by && NOTES[id])
    .reverse();
const infoHtml = L =>
  L.length
    ? `<div class="grp">Отримана інформація</div>` +
      L.map(
        id =>
          `<div class="ldm"><button type="button" class="h" data-inf="${esc(id)}"><span><b style="font-size:15px">${NOTES[id].n}</b><small>Від: ${esc(S.notes[id].by)} · ${esc(S.notes[id].at)}</small></span>${S.notes[id].read ? "" : "<em>нове</em>"}</button></div>`,
      ).join("")
    : "";
$("ldInfo").onclick = e => {
  const b = e.target.closest("[data-inf]");
  if (!b) return;
  tab("notes");
  nGo(b.dataset.inf);
};
$("ldInfB").onclick = () =>
  scanLive(d => {
    const c = $("joinCard"),
      ok = /^MARS\|(GIVE|MRK)\|/.test(String(d).trim()),
      r = ok ? useCode(d) : { e: "Це не інформація. Боєць відкриває запис в «Архіві» й натискає «Поділитися з лідером»." };
    c.hidden = !r.e;
    if (!r.e) return;
    c.style.borderLeftColor = "var(--red)";
    c.innerHTML = `<span style="color:#ff8a76">${esc(r.e)}</span>`;
  });
