// ---------- заряд телефона у верхньому рядку ----------
function batInit() {
  const bt = $("batt"),
    bi = $("batI"),
    bp = $("batPct");
  if (!navigator.getBattery) {
    if (bt) bt.style.display = "none";
    return;
  }
  navigator
    .getBattery()
    .then(b => {
      const up = () => {
        const p = Math.round(b.level * 100);
        bi.style.width = Math.max(4, p) + "%";
        bi.style.background = b.charging ? "#7bd36a" : p <= 15 ? "#e0392b" : p <= 30 ? "#e8a33a" : "";
        bp.textContent = p + "%" + (b.charging ? "⚡" : "");
      };
      up();
      ["levelchange", "chargingchange"].forEach(e => b.addEventListener(e, up));
    })
    .catch(() => {
      bt.style.display = "none";
    });
}
try {
  batInit();
} catch (e) {}
