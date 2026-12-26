// ---- живий сканер камерою (фото з галереї не приймається) ----
// Спершу вбудований розпізнавач телефона, якщо він є; далі jsQR на зменшеному кадрі: так шум камери згладжується, а кадр обробляється за частки секунди.
let camStream = null,
  camTimer = 0,
  camCb = null,
  camDet = null;
try {
  if ("BarcodeDetector" in window)
    BarcodeDetector.getSupportedFormats()
      .then(f => {
        if (f.includes("qr_code")) camDet = new BarcodeDetector({ formats: ["qr_code"] });
      })
      .catch(() => {});
} catch {}
function camStop() {
  clearTimeout(camTimer);
  camTimer = 0;
  if (camStream) camStream.getTracks().forEach(t => t.stop());
  camStream = null;
  $("camVid").srcObject = null;
  $("camScan").hidden = true;
  $("codeBox").hidden = true;
  $("camL").hidden = true;
  $("camL").setAttribute("aria-pressed", "false");
}
const camOk = t => {
  const p = t.split("|");
  return p[0] !== "MARS" || p.length !== 4 || p[1] === "CMD" || p[3].length > 60 || sig(p[1] + p[2]) === p[3];
};
async function scanLive(cb) {
  camStop();
  $("resBox").hidden = true;
  camCb = codeCb = cb;
  $("camTx").textContent = "Наведи камеру на QR";
  $("camScan").hidden = false;
  try {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw 0;
    const me = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 } },
      audio: false,
    });
    if ($("camScan").hidden || camStream) {
      me.getTracks().forEach(t => t.stop());
      return;
    }
    camStream = me;
    {
      const tk = me.getVideoTracks()[0];
      $("camL").hidden = !(tk && tk.getCapabilities && tk.getCapabilities().torch);
    }
    const v = $("camVid");
    v.srcObject = camStream;
    await v.play();
    const c = document.createElement("canvas"),
      g = c.getContext("2d", { willReadFrequently: true });
    let n = 0,
      odd = 0;
    // три види кадру по черзі: центр, увесь кадр, центр ближче
    const js = () => {
      const W = v.videoWidth,
        H = v.videoHeight,
        m = Math.min(W, H),
        k = n++ % 3,
        sw = k === 1 ? W : m * (k ? 0.55 : 0.85),
        sh = k === 1 ? H : sw,
        z = Math.min(1, (k === 1 ? 640 : 460) / Math.max(sw, sh));
      c.width = Math.round(sw * z);
      c.height = Math.round(sh * z);
      g.imageSmoothingQuality = "high";
      g.drawImage(v, (W - sw) / 2, (H - sh) / 2, sw, sh, 0, 0, c.width, c.height);
      const q = window.jsQR && jsQR(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height, { inversionAttempts: "dontInvert" });
      return (q && q.data) || "";
    };
    const tick = async () => {
      if (camStream !== me) return;
      let t = "";
      if (v.videoWidth) {
        if (camDet) {
          try {
            const r = await camDet.detect(v);
            t = (r[0] && r[0].rawValue) || "";
          } catch {
            camDet = null;
          }
          if (t && !camOk(t) && ++odd < 12) t = "";
        }
        if (!t) t = js();
      }
      if (camStream !== me) return;
      if (!t) {
        camTimer = setTimeout(tick, 50);
        return;
      }
      const f = camCb;
      camStop();
      try {
        navigator.vibrate && navigator.vibrate(60);
      } catch {}
      f && f(t);
    };
    tick();
  } catch {
    camStop();
    camCb = null;
    showRes({
      e: "Камера недоступна. Дозволь доступ до камери в налаштуваннях браузера й відкрий КПК через захищене з'єднання (https).",
      cam: true,
    });
  }
}
$("camL").onclick = async () => {
  const tk = camStream && camStream.getVideoTracks()[0],
    on = $("camL").getAttribute("aria-pressed") !== "true";
  if (!tk) return;
  try {
    await tk.applyConstraints({ advanced: [{ torch: on }] });
    $("camL").setAttribute("aria-pressed", String(on));
  } catch {
    $("camL").hidden = true;
  }
};
$("camX").onclick = () => {
  camStop();
  camCb = null;
};
$("reScan").onclick = () => scanLive(d => scanIn(d));
$("dNet").onclick = async () => {
  $("dNetSt").textContent = navigator.onLine ? "Перевіряю…" : "Немає інтернету";
  if (!navigator.onLine) return;
  await lbSync(true);
  $("dNetSt").textContent = S.dead ? "Команд поки немає. КПК перевіряє сам кожні 30 с." : "Команду отримано";
};
let dIdKey = "";
$("dScan").onclick = () => scanLive(d => scanIn(d));
