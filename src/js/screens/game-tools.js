// ---------- інструменти для гравця ----------
async function cmdSend(pid, raw) {
  const url = TABLE_URL,
    key = GAME_KEY,
    game = GAME;
  if (!navigator.onLine) return "Немає інтернету на цьому телефоні — покажи QR гравцю.";
  try {
    const sg = await hmac16(key, "cmdq:" + game + ":" + pid + "|" + JSON.stringify(raw)),
      r = await (await fetch(url, { method: "POST", body: JSON.stringify({ cmdq: { game, pid, raw }, sig: sg }) })).json();
    return r.ok
      ? "Надіслано через інтернет ✓ Гравець отримає команду, щойно його КПК матиме зв'язок (до 2 хв, мертвий — до 30 с). Запасний варіант: QR нижче."
      : "Не надіслано: " + (r.error || "помилка скрипта") + ". Покажи QR гравцю.";
  } catch {
    return "Не вдалося зв'язатися зі скриптом Google. Покажи QR гравцю.";
  }
}
async function gGive(w, extra, title) {
  const pid = ($("gPid").value || "").trim().toUpperCase();
  if (!pid) return alert("Вкажи ID гравця: скануй його QR або введи вручну.");
  const c = Object.assign({ t: "H", w, i: pid, n: Math.random().toString(36).slice(2, 8) }, extra || {});
  $("gOutBox").hidden = false;
  $("gOutT").textContent = title + " · гравцю " + pid;
  $("gSendSt").textContent = "Надсилаю через інтернет…";
  const raw = await cmdMake(c);
  qrInto($("gOut"), raw);
  $("gSendSt").textContent = await cmdSend(pid, raw);
}
$("gScanP").onclick = () =>
  scanLive(d => {
    const p = String(d).split("|");
    if (p[0] === "MARS" && p[1] === "ID") $("gPid").value = p[2].split(".")[0];
    else alert("Це не ID гравця");
  });
$("gHeal").onclick = () => gGive("heal", 0, "Лікування");
$("gRev").onclick = () => gGive("rev", 0, "Воскресіння");
$("gAchGo").onclick = () => {
  const x = $("gAch").value;
  if (!x) return alert("Обери досягнення");
  gGive("ach", { x }, "Досягнення «" + (ACH.find(a => a.id === x) || {}).n + "»");
};
const ROLES = [
  { n: "Торговець", c: { t: "R", r: "trader" } },
  { n: "Звичайний гравець (зняти роль)", c: { t: "R", r: "plain", n: "R-plain" } },
].concat(
  FACS.slice(1).map((f, i) => ({
    n: "Лідер: " + f + (f === "МСОП" ? " (і торговець)" : ""),
    c: { t: "R", r: "lead", f: i + 1, n: "R-lead-" + (i + 1) },
  })),
);
$("gRoles").onclick = async e => {
  const c = e.target.closest("[data-rcopy],[data-rqr]");
  if (!c) return;
  const r = ROLES[+(c.dataset.rcopy ?? c.dataset.rqr)],
    raw = await cmdMake({
      ...r.c,
      ...(r.c.r === "lead" && (S.ksCfg || {})[FACS[r.c.f]] ? { k: S.ksCfg[FACS[r.c.f]] } : {}),
      n: "R-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
    });
  if (c.dataset.rqr !== undefined) {
    $("roleT").textContent = r.n;
    qrInto($("roleQr"), raw);
    $("roleBox").hidden = false;
  } else {
    try {
      await navigator.clipboard.writeText(raw);
      c.textContent = "Скопійовано";
      setTimeout(() => (c.textContent = "Копіювати"), 1500);
    } catch {
      prompt("Скопіюй код:", raw);
    }
  }
};
$("roleOk").onclick = () => {
  $("roleBox").hidden = true;
};
$("svcShow").onchange = () => {
  $("svcPass").type = $("svcShow").checked ? "text" : "password";
};
$("svcLogin").onclick = async () => {
  $("svcErr").textContent = "Перевіряю пароль…";
  const e = await orgLogin($("svcPass").value);
  $("svcErr").textContent = e || "";
  if (!e) {
    $("svcPass").value = "";
    draw();
    tab("game");
  }
};
$("svcImp").onclick = async () => {
  const e = await orgKeyImport($("svcKey").value);
  $("svcErr").textContent = e || "";
  if (!e) {
    $("svcKey").value = "";
    draw();
    tab("game");
  }
};
$("svcDel").onclick = () => {
  sure("Видалити ключ організатора з цього КПК?", () => {
    if (S.sim && !simStop()) return;
    localStorage.removeItem(ORGK);
    draw();
    tab("state");
  });
};
