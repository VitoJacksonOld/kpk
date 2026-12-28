// ---- знахідка лідеру ----
// MARS|GIVE|ID~номер фракції~позивний~запис. Приймає лише лідер цієї фракції; у рейтинг і досягнення лідеру не йде.
function giveTake(id) {
  const [pid, f, cs, nid] = id.split("~"),
    fac = FACS[+f],
    n = NOTES[nid];
  if (!n) return { e: packLoaded ? "Запис пошкоджено" : "Матеріали гри не завантажено. Відкрий Архів і натисни «Завантажити»." };
  if (pid === MY_ID) return { e: "Це твоя власна знахідка. Її сканує лідер" };
  if (!S.leader) return { e: "Знахідку може прийняти лише лідер фракції" };
  if (S.leader !== fac) return { e: `Цей гравець не з твоєї фракції (${fac || "невідома"})` };
  sqAdd(pid, cs);
  const had = S.notes[nid],
    who = cs || pid;
  if (!had) {
    S.notes[nid] = { at: hhmm(), read: false, by: who };
    log(`Знахідка від ${who}: ${n.n}`);
  }
  nSel = nid;
  nOpen = true;
  nKey = "";
  S.notes[nid].read = true;
  save();
  draw();
  tab("notes");
  drawN();
  return { ok: had ? `«${n.n}» вже є у твоєму архіві` : `«${n.n}»\nПередав: ${who}` };
}
const giveShow = nid =>
  qrShow({ h: "Знахідка для лідера", t: NOTES[nid].n, n: `Код прийме лише лідер фракції ${S.faction}. Запис лишиться і в тебе.` }, [
    { raw: mk("GIVE", `${MY_ID}~${FACS.indexOf(S.faction)}~${mkCln(S.prof.cs).slice(0, 20)}~${nid}`) },
  ]);
