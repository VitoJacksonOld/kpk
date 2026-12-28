// ---------- компас: північ на диску завжди дивиться на справжню північ, трикутник угорі — куди спрямовано телефон ----------
const DECL = 8; // магнітне схилення в Україні: магнітна північ на стільки градусів східніше справжньої
let compH = 0,
  compT = 0,
  compRaw = 0,
  compAt = 0,
  compRaf = 0,
  compWas = 0;
{
  let t = "";
  for (let i = 0; i < 36; i++) t += `<path d="M0-41V${i % 9 ? (i % 3 ? -38 : -36) : -33}" transform="rotate(${i * 10})"/>`;
  const ray = (a, r, w) =>
    `<g transform="rotate(${a})"><path d="M0 ${-r}L${w} ${-w}L0 0Z" fill="#8f8672"/><path d="M0 ${-r}L${-w} ${-w}L0 0Z" fill="#d9cdb4"/></g>`;
  $("mComp").innerHTML =
    `<svg viewBox="-50 -50 100 100"><circle r="46" fill="#100e0cd9" stroke="#8f8672" stroke-width="1.6"/><g id="mDial"><g stroke="#8f8672" stroke-width="1">${t}</g>${[45, 135, 225, 315].map(a => ray(a, 15, 3.4)).join("")}${[90, 180, 270].map(a => ray(a, 22, 4)).join("")}<path d="M0-22L4-4L0 0L-4-4Z" fill="#e0412f"/><circle r="2.4" fill="#16130f" stroke="#d9cdb4"/>${[
      ["Пн", 0, -26],
      ["Сх", 27, 0],
      ["Пд", 0, 27],
      ["Зх", -27, 0],
    ]
      .map(
        ([n, x, y], i) =>
          `<text data-cx="${x}" data-cy="${y}" x="${x}" y="${y + 3.6}" text-anchor="middle" font-family="Oswald,sans-serif" font-weight="600" font-size="10.5" fill="${i ? "#e6dcc6" : "#ff6a55"}">${n}</text>`,
      )
      .join("")}</g><path d="M0-49L5-40H-5Z" fill="#ef8f22" stroke="#16130f"/></svg>`;
}
function compDraw() {
  compRaf = 0;
  let d = ((((compT - compH) % 360) + 540) % 360) - 180;
  compH = Math.abs(d) < 0.4 ? compT : compH + d * 0.2;
  $("mDial").setAttribute("transform", `rotate(${(-compH).toFixed(1)})`);
  $("mDial")
    .querySelectorAll("text")
    .forEach(t => t.setAttribute("transform", `rotate(${compH.toFixed(1)} ${t.dataset.cx} ${t.dataset.cy})`));
  if (compH !== compT && mapOn()) compRaf = requestAnimationFrame(compDraw);
}
// Курс — куди дивиться верх екрана. Коли телефон тримають майже вертикально, береться напрям погляду крізь екран: інакше стрілка стрибає.
function compEv(e) {
  let h = null;
  const R = Math.PI / 180,
    th = ((screen.orientation && screen.orientation.angle) || 0) * R;
  if (typeof e.webkitCompassHeading === "number") h = e.webkitCompassHeading + th / R;
  else if (e.alpha !== null && (e.absolute || e.type === "deviceorientationabsolute")) {
    const a = e.alpha * R,
      b = (e.beta || 0) * R,
      g = (e.gamma || 0) * R,
      sa = Math.sin(a),
      ca = Math.cos(a),
      sb = Math.sin(b),
      cb = Math.cos(b),
      sg = Math.sin(g),
      cg = Math.cos(g),
      S1 = Math.sin(th),
      C1 = Math.cos(th);
    const X = [cg * ca - sg * sb * sa, cg * sa + sg * sb * ca, -sg * cb],
      Y = [-sa * cb, ca * cb, sb],
      Z = [-sg * ca - cg * sb * sa, -sg * sa + cg * sb * ca],
      U = X.map((v, i) => v * S1 + Y[i] * C1),
      t = Math.max(0, Math.min(1, (Math.abs(U[2]) - 0.7) / 0.25)),
      q = Math.sign(U[2]) * t;
    const E = U[0] * (1 - t) + Z[0] * q,
      N = U[1] * (1 - t) + Z[1] * q;
    if (Math.hypot(E, N) > 0.1) h = Math.atan2(E, N) / R;
  }
  if (h === null || !isFinite(h)) return;
  compAt = Date.now();
  compRaw = h + DECL;
  compSet();
}
function compSet() {
  compT = (((compRaw + (S.compOff || 0)) % 360) + 360) % 360;
  if (!compRaf) compRaf = requestAnimationFrame(compDraw);
  const v = $("cmpV");
  if (v) v.textContent = compTx();
  if (v && mSel === "comp" && !compWas) {
    compWas = 1;
    compSheet();
  }
}
const compTx = () =>
  Date.now() - compAt > 3000
    ? "немає даних"
    : (Math.round(compT) % 360) +
      "° · " +
      ["північ", "північний схід", "схід", "південний схід", "південь", "південний захід", "захід", "північний захід"][
        Math.round(compT / 45) % 8
      ];
function compSheet() {
  const sh = $("msheet");
  sh.innerHTML = `<b>Компас</b><span>Верх телефона дивиться: <em id="cmpV" style="color:var(--fg);font-style:normal">${compTx()}</em>${Date.now() - compAt > 3000 ? "<br>Телефон не дає даних компаса. У додатку Claude вони закриті: відкрий це посилання в Chrome і дозволь рух." : "<br>Показує неправильно? Поводи телефоном вісімкою подалі від металу. Якщо не допомогло, направ верх телефона точно на північ і натисни кнопку."}</span><div class="mkf"><button class="btn am" type="button" data-cn="1">Тут північ</button><button class="btn" type="button" data-cr="1"${S.compOff ? "" : " disabled"}>Скинути</button></div>`;
  sh.hidden = false;
}
$("msheet").addEventListener("click", e => {
  const b = e.target.closest("[data-cn],[data-cr]");
  if (!b) return;
  if (b.dataset.cn) {
    if (Date.now() - compAt > 3000) return;
    S.compOff = Math.round((((-compRaw % 360) + 540) % 360) - 180);
  } else S.compOff = 0;
  save();
  compSet();
  compSheet();
});
const compOn = () => ["deviceorientationabsolute", "deviceorientation"].forEach(t => addEventListener(t, compEv)),
  compOff = () => ["deviceorientationabsolute", "deviceorientation"].forEach(t => removeEventListener(t, compEv));
$("mComp").onclick = async () => {
  motOn();
  mSel = mSel === "comp" ? null : "comp";
  drawMap(true);
};

// анабіотик із запасу
document.addEventListener("click", e => {
  if (e.target.id !== "anaBtn" || !emiPhase() || !S.anabioN || S.dead) return;
  S.anabioN--;
  S.anabio = S.emiStart;
  log("Вколото анабіотик");
  findTone();
  save();
  draw();
});
