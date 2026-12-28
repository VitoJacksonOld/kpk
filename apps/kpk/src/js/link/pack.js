// ---------- матеріали гри (пакет) ----------
const packUrl = f => new URL(PACK_DIR + f, document.baseURI).href;
const packMem = new Map(),
  packBox = async () => {
    try {
      return await caches.open(PACK_CACHE);
    } catch {
      return { match: async u => packMem.get(u)?.clone(), put: async (u, q) => void packMem.set(u, q) };
    }
  };
async function packFile(f) {
  try {
    const c = await packBox(),
      r = await c.match(packUrl(f));
    return r ? URL.createObjectURL(await r.blob()) : null;
  } catch {
    return null;
  }
}
function packApply(m) {
  (m.items || []).forEach(it => {
    NOTES[it.id] = {
      t: it.type === "audio" ? "audio" : it.type === "msg" ? "msg" : "doc",
      n: it.title,
      s: it.sub || "",
      b: (it.text || "")
        .split(/\n+/)
        .filter(Boolean)
        .map(t => ["", t]),
      file: it.file || "",
      img: it.img || "",
      bg: it.bg || "",
    };
  });
  packV = m.version || 0;
  packLoaded = !!(m.items && m.items.length);
}
function packUi(txt, ok) {
  $("packTx").textContent = $("regPackTx").textContent = txt;
  $("packBar").classList.toggle("ok", !!ok);
  $("regPack").classList.toggle("ok", !!ok);
  $("regPackBtn").hidden = !!ok;
  $("regGo").disabled = !packLoaded;
}
async function packRestore() {
  try {
    const c = await packBox(),
      r = await c.match(packUrl("manifest.json"));
    if (r) {
      const m = await r.json();
      packApply(m);
      packUi(`Матеріали гри збережено (${(m.items || []).length})`, true);
      nKey = "";
      drawN();
    }
  } catch {}
}
async function packDownload() {
  const b = $("packBtn"),
    b2 = $("regPackBtn");
  b.disabled = b2.disabled = true;
  packUi("Завантаження…");
  try {
    const c = await packBox(),
      mr = await fetch(packUrl("manifest.json") + "?t=" + Date.now(), { cache: "no-store" });
    if (!mr.ok) throw 0;
    const m = await mr.clone().json(),
      items = m.items || [];
    let n = 0;
    for (const it of items) {
      for (const f of [it.file, it.img])
        if (f) {
          const r = await fetch(packUrl(f), { cache: "no-store" });
          if (!r.ok) throw 0;
          await c.put(packUrl(f), r);
        }
      packUi(`Завантаження ${++n}/${items.length}…`);
    }
    await c.put(packUrl("manifest.json"), mr);
    await Promise.race([mapFetch(), new Promise(r => setTimeout(r, 8000))]);
    packApply(m);
    packUi(`Матеріали гри збережено (${items.length})`, true);
    nKey = "";
    drawN();
  } catch {
    if (packLoaded) packUi("Матеріали гри збережено", true);
    else packUi("Не вдалося завантажити. Перевір інтернет і спробуй ще раз.");
  }
  b.disabled = b2.disabled = false;
}
$("packBtn").onclick = $("regPackBtn").onclick = packDownload;
packRestore()
  .then(() => packUi(packLoaded ? $("packTx").textContent : "Матеріали гри не завантажено", packLoaded))
  .then(packFresh);
// матеріали вже є, але вийшла новіша версія — КПК довантажує її сам, коли є інтернет
async function packFresh() {
  if (!packLoaded || !navigator.onLine) return;
  try {
    const r = await fetch(packUrl("manifest.json") + "?t=" + Date.now(), { cache: "no-store" });
    if (r.ok && ((await r.json()).version || 0) > packV) await packDownload();
  } catch {}
}
addEventListener("online", packFresh);
