// ---------- датчик по Bluetooth ----------
const SENS_SVC = "4d415253-0001-4000-8000-00805f9b34fb",
  SENS_CH = "4d415253-0002-4000-8000-00805f9b34fb",
  SENS_CFG = "4d415253-0003-4000-8000-00805f9b34fb",
  SENS_HIST = "4d415253-0004-4000-8000-00805f9b34fb"; // пам'ять зон, є з прошивки 0.7
let sensCfgCh = null,
  sensPushBusy = false,
  sensPushAgain = false;
const sensWrite = v => gattQ(() => sensCfgCh.writeValue(v));
// передаємо датчику пороги зон і розклад викидів: пищалка працює сама, навіть коли телефон сів
async function sensPush() {
  if (!sensCfgCh) return;
  if (sensPushBusy) {
    sensPushAgain = true;
    return;
  }
  sensPushBusy = true;
  try {
    const T = TH(),
      o = +S.sensOff || 0,
      enc = x => new TextEncoder().encode(x);
    await sensWrite(enc("C|" + [T.aW, T.aM, T.aN, T.rW, T.rM, T.rS, T.bs].map(v => Math.round(v + o)).join("|")));
    const d = new Date(),
      ns = d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds(),
      it = [];
    ((S.cfg && S.cfg.emis) || [])
      .filter(m => m.c !== undefined)
      .forEach(m => {
        let st = m.c * 60 - ns;
        if (st + m.on < 0) st += 86400;
        if (st <= 3600 * 3) it.push(st + "," + m.on);
      });
    await sensWrite(enc("E|" + it.slice(0, 8).join(";")));
  } catch {}
  sensPushBusy = false;
  if (sensPushAgain) {
    sensPushAgain = false;
    setTimeout(sensPush, 300);
  }
}
setInterval(sensPush, 60000);
const BKIND = { A: "Аномалія", R: "Радіація", B: "База", S: "Укриття", P: "Контролер" };
let sensDev = null,
  sensCh = null,
  sensLast = "",
  sensWant = false,
  sensTry = 0;
function sensUi(st, hint) {
  if (hint !== undefined) $("sHint").textContent = hint;
  const bt = sensWant ? "Відключити датчик" : "Під'єднати датчик";
  detBtn(bt);
  $("regSensBtn").textContent = bt;
  $("regSensSt").textContent = st + (hint ? ". " + hint : "");
  try {
    draw();
  } catch {}
}
function sensMsg(txt) {
  sensLast = txt;
  const p = txt.split("|");
  if (cur === "find") fIn(p);
  if (p[0] === "P") {
    // хвиля контролера приходить окремо від зони й саму зону не змінює
    if (!S.sim) {
      gameTick();
      if (!gapW) psiWave(p[2]); // хвилі, що були до пробудження, прийдуть із пам'яті датчика
    }
    return;
  }
  // у фоні таймери сплять, а датчик пише далі: час до цієї миті дораховуємо зі старою зоною
  if (!S.sim) {
    const nk = cur === "find" ? "clear" : sensPlace(p);
    gameTick(nk);
    if (nk === "clear" && sensSeen && Date.now() - sensSeen > SENS_OUT) sensSet("clear");
  }
  sensApply(p);
  if (p.length === 4 && BKIND[p[0]]) detSet(+p[3], BKIND[p[0]]);
  else detSet(null);
  detSrc(p.length === 4 && BKIND[p[0]] ? BKIND[p[0]] + " · рівень " + p[1] + " · №" + p[2] : "");
}
const SENS_FAC = ["Вільні", "Бандити", "Долг", "Воля", "МСОП"];
let sensSeen = 0;
const SENS_OUT = 2000; // мс без сигналу маячка, після яких гравець уже поза зоною
function sensPlace(p) {
  if (p.length !== 4 || !BKIND[p[0]]) return "clear";
  const r = +p[3] - (+S.sensOff || 0),
    l = +p[1],
    T = TH();
  if (p[0] === "A") return r >= T.aN ? "anomNear" : r >= T.aM ? "anomMid" : r >= T.aW ? "anomWeak" : "clear";
  if (p[0] === "R") return r >= T.rS ? "radStrong" : r >= T.rM ? "radMid" : r >= T.rW ? "radWeak" : "clear";
  if (p[0] === "B") return r >= T.bs && SENS_FAC[l - 1] ? "base:" + SENS_FAC[l - 1] : "clear";
  if (p[0] === "S") return r >= T.bs ? "shelter" : "clear";
  return "clear";
}
// центр плями: лічильник Гейгера «зашкалює»
const radCore = () => S.place === "radStrong";
function sensSet(k) {
  if (S.place === k) return;
  if (k.startsWith("anom") && !S.place.startsWith("anom")) S.st.anomIn++;
  S.place = k;
  draw();
  save();
}
let sensNear = 0;
function sensApply(p) {
  let k = cur === "find" && !S.sim ? "clear" : sensPlace(p); // шукаючи маячки, організатор не отримує шкоди
  if (k === "anomNear") {
    if (++sensNear < 2) k = "anomMid";
  } else sensNear = 0;
  if (k !== "clear") {
    sensSeen = Date.now();
    sensSet(k);
  } else if (p.length === 4) {
    sensSeen = Date.now();
    sensSet("clear");
  }
}
setInterval(() => {
  if (sensSeen && Date.now() - sensSeen > SENS_OUT && S.place !== "clear") {
    if (!S.sim) gameTick();
    detSet(null);
    sensSet("clear");
  }
}, 250);
async function sensConnect(auto) {
  auto = auto === true;
  if (!btOk()) return sensUi("Не підтримується", "Потрібен Chrome на Android. На iPhone — браузер Bluefy.");
  sensWant = true;
  sensUi("Пошук датчика…", "Увімкни Bluetooth і геолокацію на телефоні.");
  try {
    if (!sensDev) {
      let d = null;
      if (navigator.bluetooth.getDevices) {
        try {
          d = (await navigator.bluetooth.getDevices()).find(x => /^MARS-/.test(x.name || "")) || null;
        } catch {}
      }
      if (d) sensDev = d;
      else if (auto) throw { name: "AutoNone" };
      else sensDev = await navigator.bluetooth.requestDevice({ filters: [{ namePrefix: "MARS-" }], optionalServices: [SENS_SVC] });
      sensDev.addEventListener("gattserverdisconnected", sensDrop);
      if (d && sensDev.watchAdvertisements) {
        sensUi("Шукаю датчик поруч…", "");
        await new Promise(res => {
          const ac = new AbortController(),
            t = setTimeout(() => {
              ac.abort();
              res();
            }, 9000);
          sensDev.addEventListener(
            "advertisementreceived",
            () => {
              clearTimeout(t);
              ac.abort();
              res();
            },
            { once: true },
          );
          sensDev.watchAdvertisements({ signal: ac.signal }).catch(() => {
            clearTimeout(t);
            res();
          });
        });
      }
    }
    sensUi("Підключення…");
    const srv = await sensDev.gatt.connect(),
      svc = await srv.getPrimaryService(SENS_SVC);
    sensCh = await svc.getCharacteristic(SENS_CH);
    try {
      sensCfgCh = await svc.getCharacteristic(SENS_CFG);
    } catch {
      sensCfgCh = null;
    }
    try {
      histCh = await svc.getCharacteristic(SENS_HIST);
    } catch {
      histCh = null;
    }
    S.sensHist = !!histCh;
    sensCh.addEventListener("characteristicvaluechanged", e => {
      if (!S.sim) sensMsg(new TextDecoder().decode(e.target.value));
    });
    await gattQ(() => sensCh.startNotifications());
    {
      const v0 = new TextDecoder().decode(await gattQ(() => sensCh.readValue()));
      if (!S.sim) sensMsg(v0);
    }
    sensTry = 0;
    sensSeen = Date.now();
    sensUi("На зв'язку: " + sensDev.name, "");
    S.sensAuto = true;
    save();
    sensPush();
  } catch (e) {
    sensWant = false;
    sensDev = null;
    if (auto && e && e.name === "AutoNone")
      return sensUi(
        "Не підключено",
        navigator.bluetooth.getDevices
          ? "Натисни «Під'єднати датчик» один раз — далі КПК підключатиметься сам."
          : "Цей браузер не вміє підключатись сам: натискай «Під'єднати датчик» після оновлення сторінки.",
      );
    if (auto || S.sensAuto) {
      sensUi("Датчик не знайдено, пробую ще…", "");
      setTimeout(() => {
        if (!sensWant && S.sensAuto) sensConnect(true);
      }, 6000);
      return;
    }
    sensUi(
      "Не вдалося підключитись",
      e && e.name === "NotFoundError" ? "Датчик не обрано або не знайдено." : String((e && e.message) || e),
    );
  }
}
function sensDrop() {
  if (!S.sim) gameTick();
  sensCfgCh = null;
  histCh = null;
  detSet(null);
  sensSeen = 0;
  sensSet("clear");
  detSrc("");
  if (sensWant && sensTry < 5) {
    sensTry++;
    sensUi("Втрачено зв'язок, повтор " + sensTry + "…");
    setTimeout(() => sensConnect(), 2000);
  } else {
    sensWant = false;
    sensUi("Не підключено");
    if (S.sensAuto)
      setTimeout(() => {
        if (!sensWant && S.sensAuto) sensConnect(true);
      }, 6000);
  }
}
function sensOff() {
  S.sensAuto = false;
  save();
  detSet(null);
  sensWant = false;
  sensSeen = 0;
  sensSet("clear");
  detSrc("");
  try {
    sensDev && sensDev.gatt.connected && sensDev.gatt.disconnect();
  } catch {}
  sensDev = null;
  sensUi("Не підключено", "");
}
if (typeof S.sensOff !== "number") S.sensOff = -17;
S.sensOff = Math.max(-35, Math.min(-17, S.sensOff));
// чутливість: КПК зсуває пороги, а за 0,6 с передає їх датчику
let sensOffT = 0;
function setSensOff(v) {
  v = Math.round(Math.max(-35, Math.min(-17, v)));
  if (v === S.sensOff) return;
  S.sensOff = v;
  knobShow(v);
  save();
  clearTimeout(sensOffT);
  sensOffT = setTimeout(sensPush, 600);
  if (sensLast) sensApply(sensLast.split("|"));
}
$("sConn").onclick = $("dbtn").onclick = $("regSensBtn").onclick = () => (sensWant ? sensOff() : sensConnect());
$("dbtn").addEventListener("keydown", e => {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    $("dbtn").onclick();
  }
});
function detBtn(t) {
  const c = sensWant ? "#4cff2e" : "#ff3d2a";
  $("sConn").textContent = t;
  $("dbt").textContent = t.toUpperCase();
  $("dbl").setAttribute("fill", c);
  $("dblg").setAttribute("fill", c);
}
$("sensWarn").onclick = () => {
  if (S.sim) return tab("sim");
  sensTap();
};
