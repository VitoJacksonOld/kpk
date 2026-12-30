// ---------- налаштування збірки ----------
// чи дає сторінці браузер цю можливість: буває, що вона є, але закрита для вбудованої сторінки
function polOk(n) {
  try {
    const p = document.permissionsPolicy || document.featurePolicy;
    return !p || !p.features().includes(n) || p.allowsFeature(n);
  } catch {
    return true;
  }
}
function btOk() {
  return !!navigator.bluetooth && polOk("bluetooth");
}
const KPK_VER = "6";
const GAME = "МАРС-5"; // назва гри: під нею таблиця тримає розклад, мапу, рейтинг і завдання
const GAME_KEY = "MARS7777777"; // ключ гри: той самий, що у властивостях Google-скрипта. Перед грою замінити в обох місцях
const TABLE_URL = "https://script.google.com/macros/s/AKfycbyzL8pq6CIOJjKpr98LSiNX_8GhqPNnffdYkYtRRy6mVFrFJGx6e94zkjbi3uoTMTRFgA/exec";
const STAT_MS = 1800000; // показники, розклад викидів і мапа йдуть раз на 30 хв (link/table-sync.js)
