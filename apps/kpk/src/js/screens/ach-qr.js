// ---------- організатор: досягнення за QR ----------
// Гравець виконав умову, а КПК не зарахував (сів датчик тощо): організатор вибирає досягнення й показує код.
// Код підписано, діє 10 хв і сам оновлюється, поки вікно відкрите; фото старого коду не спрацює.
const ACQ_SEC = 600;
let acqId = "",
  acqAt = 0;
function achQrList() {
  let g = "";
  $("gAchL").innerHTML = ACH.map(a => {
    const h = a.g === g ? "" : `<div class="lbl">${a.g}</div>`;
    g = a.g;
    return `${h}<button type="button" class="acq" data-acq="${a.id}"><b>${a.n}</b><small>За що: ${a.c}</small></button>`;
  }).join("");
}
async function acqDraw() {
  acqAt = nowS();
  const id = acqId,
    raw = await cmdMake({ t: "A", x: id, e: nowS() + ACQ_SEC });
  if (id === acqId) qrInto($("aqQr"), raw);
}
$("gAchL").onclick = e => {
  const b = e.target.closest("[data-acq]"),
    a = b && ACH.find(x => x.id === b.dataset.acq);
  if (!a) return;
  acqId = a.id;
  $("aqT").textContent = a.n;
  $("aqC").textContent = "За що: " + a.c;
  $("aqP").textContent = "Бонус: " + a.p;
  const pid = ($("gPid").value || "").trim().toUpperCase();
  $("aqSend").hidden = !pid;
  $("aqSend").textContent = "Надіслати гравцю " + pid;
  $("achBox").hidden = false;
  acqDraw();
};
// раз на секунду з drawGame: код, показаний понад 5 хв, підписується заново
function acqTick() {
  if (acqId && nowS() - acqAt > ACQ_SEC / 2) acqDraw();
}
const acqHide = () => {
  acqId = "";
  $("achBox").hidden = true;
};
$("aqOk").onclick = acqHide;
$("aqSend").onclick = async () => {
  const x = acqId;
  acqHide();
  await gGive("ach", { x }, "Досягнення «" + ACH.find(a => a.id === x).n + "»");
  $("gOutBox").scrollIntoView({ block: "center" });
};
