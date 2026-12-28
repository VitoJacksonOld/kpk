// ---- налаштування ----
const stSync = () => {
  $("stTac").setAttribute("aria-checked", !!S.tac);
  $("stFs").setAttribute("aria-checked", fsFull());
  $("sndRow").setAttribute("aria-checked", S.snd !== 0);
  $("stPk").textContent = packLoaded ? "Завантажено" : "Не завантажено";
  const on = !!(sensDev && sensDev.gatt && sensDev.gatt.connected);
  $("mdSn").textContent = on ? "На зв'язку" : btOk() ? "Підключити" : "Немає Bluetooth";
  const nw = (S.ntf || []).filter(n => n.nw).length;
  $("mdNt").textContent = nw ? nPl(nw, "нове", "нові", "нових") : "";
  $("mdEv").textContent = "";
  $("mdSv").textContent = isOrg() ? "" : "Пароль";
};
$("stTac").onclick = () => {
  S.tac = S.tac ? 0 : 1;
  save();
  tacPlace();
  stSync();
};
$("stFs").onclick = () => {
  fsToggle().then(stSync);
};
document.addEventListener("fullscreenchange", stSync);
$("stPack").onclick = () => $("packBtn").click();
$("mdBell").onclick = ntOpen;
function sensTap() {
  if (!btOk()) return alert("Тут немає Bluetooth. Відкрий КПК у Chrome на Android або в Bluefy на iPhone.");
  if (!sensWant) return sensConnect();
  if (!(sensDev && sensDev.gatt && sensDev.gatt.connected)) return alert("Шукаю датчик. Перевір, чи він увімкнений і чи поруч.");
  sure("Відключити датчик?", sensOff);
}
$("mdSens").onclick = sensTap;
setInterval(() => (cur === "more" || cur === "set") && stSync(), 1000);
