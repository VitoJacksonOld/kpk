// тримати КПК живим, коли він згорнутий: доки датчик під'єднано, грає нечутний звук (40 Гц, −55 дБ), і Android не присипляє сторінку
let kaEl = null;
function kaWav() {
  const r = 8000,
    n = r * 10,
    b = new DataView(new ArrayBuffer(44 + n * 2)),
    w = (o, t) => [...t].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0)));
  w(0, "RIFF");
  b.setUint32(4, 36 + n * 2, true);
  w(8, "WAVEfmt ");
  b.setUint32(16, 16, true);
  b.setUint16(20, 1, true);
  b.setUint16(22, 1, true);
  b.setUint32(24, r, true);
  b.setUint32(28, r * 2, true);
  b.setUint16(32, 2, true);
  b.setUint16(34, 16, true);
  w(36, "data");
  b.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) b.setInt16(44 + i * 2, Math.round(60 * Math.sin((2 * Math.PI * 40 * i) / r)), true);
  return URL.createObjectURL(new Blob([b], { type: "audio/wav" }));
}
function kaSync() {
  const on = sensWant && !S.sim;
  if (!on) {
    if (kaEl && !kaEl.paused) kaEl.pause();
    return;
  }
  if (!kaEl) {
    kaEl = new Audio(kaWav());
    kaEl.loop = true;
  }
  if (!kaEl.paused) return;
  kaEl
    .play()
    .then(() => {
      try {
        const m = navigator.mediaSession;
        m.metadata = new MediaMetadata({ title: "КПК працює", artist: "Рахує здоров'я й радіацію" });
        ["play", "pause", "stop"].forEach(a => {
          try {
            m.setActionHandler(a, () => kaEl.play().catch(() => {}));
          } catch {}
        });
      } catch {}
    })
    .catch(() => {});
}
document.addEventListener("pointerdown", kaSync, { passive: true });
setInterval(kaSync, 5000);
document.addEventListener("visibilitychange", () => {
  if (!S.sim && !document.hidden) {
    gameTick();
    draw();
  }
  kaSync();
});
// після перезавантаження сторінки — підключитись до раніше обраного датчика самостійно
setTimeout(() => {
  if (S.sensAuto && !sensWant && navigator.bluetooth) sensConnect(true);
}, 1500);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && S.sensAuto && !sensWant && !(sensDev && sensDev.gatt && sensDev.gatt.connected) && navigator.bluetooth)
    sensConnect(true);
});
