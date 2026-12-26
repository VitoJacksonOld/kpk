// ---------- QR-зображення ----------
function qrInto(el, text) {
  if (!window.qrcode) {
    el.textContent = text;
    return;
  }
  const q = qrcode(0, "M");
  q.addData(text);
  q.make();
  el.innerHTML = q.createImgTag(4, 0);
}
const idCode = () => mk("ID", `${MY_ID}.${csName()}~${Math.max(0, FACS.indexOf(S.faction))}`),
  idName = t => String(t).replace(/~\d$/, ""); // у кінці ID-коду — номер фракції, щоб лідер бачив, чи це свій
