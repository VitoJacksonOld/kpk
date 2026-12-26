// ---------- пси-удар: крик контролера, вібрація й спалах на екрані ----------
let psiBuf = null,
  psiT = 0;
async function psiLoad() {
  if (psiBuf || !ac) return;
  try {
    psiBuf = await ac.decodeAudioData(await (await fetch(PSI_SND)).arrayBuffer());
  } catch {}
}
addEventListener("pointerdown", psiLoad);
function psiScream() {
  if (ac && ac.state === "running" && psiBuf) {
    const b = ac.createBufferSource();
    b.buffer = psiBuf;
    b.connect(ac.destination);
    b.start();
  } else new Audio(PSI_SND).play().catch(() => {});
}
function psiFx(dm) {
  if (simQuiet) return;
  psiScream();
  try {
    navigator.vibrate && navigator.vibrate([500, 120, 500]);
  } catch {}
  $("psiTx").textContent = "−" + Math.round(dm) + " % здоров'я";
  const b = $("psiFx");
  b.hidden = false;
  clearTimeout(psiT);
  psiT = setTimeout(() => (b.hidden = true), 2200);
}
