// ---- реєстрація: спершу перевірка телефона, датчик і матеріали, потім анкета ----
const RG_CH = [
  ["bt", "Bluetooth для датчика", () => btOk()],
  ["cam", "Камера для QR", () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && polOk("camera"))],
  ["gps", "Геолокація для мапи", () => !!navigator.geolocation && polOk("geolocation")],
  [
    "mem",
    "Пам'ять для збереження гри",
    () => {
      try {
        localStorage.setItem("kpk-try", "1");
        localStorage.removeItem("kpk-try");
        return true;
      } catch {
        return false;
      }
    },
  ],
];
function regCheck() {
  $("rgCh").innerHTML = RG_CH.map(([k, n, f]) => {
    const ok = f();
    return `<li class="${ok ? "ok" : "no"}"><span>${n}</span><b>${ok ? "Є" : "Немає"}</b></li>`;
  }).join("");
}
const regStep = n => {
  $("v-reg").dataset.st = n;
  $("v-reg").scrollTop = 0;
};
regCheck();
regStep(1);
$("rgNext").onclick = () => regStep(2);
$("rgBack").onclick = () => regStep(1);
$("regFac").addEventListener("change", e => {
  document.body.dataset.f = e.target.value;
});
