// ---------- КПК працює лише в одному вікні ----------
// Застосунок і вкладка браузера мають спільне сховище: два КПК затирали б одне одному гроші й квитанції.
// Вікно тримає замок. Друге показує «вже відкрито», а кнопкою може забрати керування собі.
const WIN = "kpk-mars-window";
const winChan = typeof BroadcastChannel === "function" ? new BroadcastChannel(WIN) : null;
const winGo = busy => location.replace(location.pathname + (busy ? "?busy" : ""));
let winFree = () => {};
function winLost() {
  if (winOff) return;
  winOff = true;
  winGo(true);
}
function winMine() {
  let raw = bootRaw;
  try {
    raw = localStorage.getItem(PLAYER);
  } catch {}
  if (raw !== bootRaw) return location.reload(); // поки чекали, інше вікно щось записало: читаємо свіже
  winOwn = true;
  if (savePend) save();
}
function winTake(n) {
  navigator.locks
    .request(WIN, { ifAvailable: true }, l => {
      if (!l) return "busy";
      winMine();
      return new Promise(r => (winFree = r));
    })
    .then(
      r => {
        if (r !== "busy") return;
        // щойно закрите або перезавантажене вікно звільняє замок не миттєво
        if (n > 0) setTimeout(winTake, 250, n - 1);
        else winLost();
      },
      e => (winOwn && e.name === "AbortError" ? winLost() : winOwn || winMine()), // AbortError — замок забрали
    );
}
if (navigator.locks && window.isSecureContext) {
  winOwn = false;
  if (winChan)
    winChan.onmessage = e => {
      if (e.data !== "take" || !winOwn || winOff) return;
      save();
      winOff = true;
      winFree();
      winGo(true);
    };
  winTake(8);
}
