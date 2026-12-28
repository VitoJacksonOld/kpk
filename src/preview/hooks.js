// Лише показова версія: доступ до нутрощів КПК для смужки вгорі й автоперевірок. У гру не потрапляє.
let onQr = null,
  fDemo = 0;
{
  const q0 = qrInto,
    m0 = mayOpen,
    f0 = fOn;
  qrInto = (el, text) => {
    if (onQr) onQr(text);
    q0(el, text);
  };
  mayOpen = v => m0(v) || (v === "find" && !!fDemo);
  fOn = () => !!fDemo || f0();
  // у вбудованій сторінці повний екран закритий: ховаємо хоча б смужку
  const B = document.body.classList,
    t0 = fsToggle,
    u0 = fsFull;
  fsFull = () => u0() || B.contains("fsx");
  fsToggle = async () => {
    if (B.contains("fsx")) {
      B.remove("fsx");
      return fsDraw();
    }
    await t0();
  };
  fsDenied = () => {
    B.add("fsx");
    fsDraw();
    alert("Цей додаток не дає розгорнути сторінку на весь екран. Відкрий КПК у Chrome. Поки що я сховав лише верхню смужку. Натисни кнопку ще раз, щоб її повернути.");
  };
  // claude.ai дає компас лише після власного дозволу
  const mo0 = motOn;
  let asked = false;
  motOn = async () => {
    await mo0();
    if (asked || Date.now() - compAt < 3000 || !window.claude || !window.claude.use) return;
    asked = true;
    try {
      const p = await window.claude.use("permissions");
      if (p) await p.request(["motion"]);
    } catch {}
  };
}
window.__kpk = {
  MAP,
  NOTES,
  pre: EMI_PRE,
  get S() {
    return S;
  },
  get cur() {
    return cur;
  },
  get head() {
    return compT;
  },
  get compLive() {
    return Date.now() - compAt < 3000;
  },
  comp: h => {
    compAt = Date.now();
    compRaw = h;
    compSet();
  },
  draw: () => draw(),
  tab: v => tab(v),
  log: m => log(m),
  flip: v => chFlip(v),
  id: () => MY_ID,
  mk: (a, b) => mk(a, b),
  code: c => useCode(c),
  scan: r => scanIn(r),
  cmd: async r => useCmd(await cmdOpen(r)),
  bt: () => btOk(),
  fIn: p => fIn(p),
  fb: k => fB[k],
  demo: v => (fDemo = v),
  onQr: f => (onQr = f),
};
