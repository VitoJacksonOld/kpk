// ---- компас: дозвіл телефона ----
// Дані є лише там, де браузер їх дає. Якщо за 1,5 с нічого не прийшло — кажемо чому, а не показуємо вигадане.
async function motOn() {
  try {
    const D = window.DeviceOrientationEvent;
    if (D && D.requestPermission) await D.requestPermission();
  } catch {}
}
// двома пальцями збільшується мапа, а не вся сторінка
["gesturestart", "gesturechange"].forEach(t => document.addEventListener(t, e => e.preventDefault(), { passive: false })); // iPhone
document.addEventListener("touchmove", e => e.touches.length > 1 && e.cancelable && e.preventDefault(), { passive: false });
