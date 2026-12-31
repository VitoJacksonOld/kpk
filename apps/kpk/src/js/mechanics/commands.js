// ---------- стан гри ----------
// час викиду задається годинником доби (14:30), зараховується від старту гри; на паузі годинник стоїть
const emAt = m => {
  if (m.c === undefined) return m.at;
  const g = S.game;
  if (!g || !g.a) return m.c * 60;
  const d = new Date(g.a * 1000);
  let s = m.c * 60 - (d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds());
  if (s < 0) s += 86400;
  return s;
};
const clk = c => String(Math.floor(c / 60)).padStart(2, "0") + ":" + String(c % 60).padStart(2, "0");
const nowS = () => Math.floor(Date.now() / 1000);
const gtime = () => {
  const g = S.game;
  if (!g || g.st === "wait" || !g.a) return 0;
  return Math.max(0, (g.st === "run" ? nowS() : g.q) - g.a - g.p);
};
function achGive(id) {
  const a = ACH.find(x => x.id === id);
  if (!a) return { e: "Невідоме досягнення" };
  if (S.ach[a.id]) return { e: "Це досягнення в тебе вже є" };
  S.ach[a.id] = hhmm();
  toastQ.push(a);
  mark("ach");
  tqAdd("ach", { name: a.n + " (від організатора)", perk: a.p });
  return { ok: "Досягнення від організатора: «" + a.n + "»" };
}
// QR досягнення: отримає кожен, хто відсканує, поки код діє (c.e — до якого часу, с)
function achQr(c) {
  if (!(c.e > nowS())) return { e: "Код застарів: він діє 10 хвилин. Попроси організатора показати новий і перевір час на телефоні" };
  const r = achGive(c.x);
  if (r.e) return r;
  log(r.ok);
  findTone();
  save();
  draw();
  return r;
}
function useCmd(c) {
  if (c.t === "A") return achQr(c);
  if (c.t === "G") return { e: "Команди старту й паузи більше не використовуються: викиди йдуть за годинником" };
  if (c.t === "H") {
    if (c.i !== MY_ID) return { e: "Цей код виданий іншому гравцю" };
    const key = "CMD:" + c.n;
    if (S.used.includes(key)) return { e: "Цей код уже використано" };
    let m = "";
    if (c.w === "heal") {
      if (S.dead) return { e: "Ти загинув: потрібне воскресіння" };
      S.hp = 100;
      S.rad = 0;
      m = "Організатор вилікував тебе: здоров'я 100 %, радіація 0 %";
    } else if (c.w === "rev") {
      if (!S.dead) return { e: "Ти живий — воскресіння не потрібне" };
      S.dead = false;
      S.zombie = false;
      S.hp = 100;
      S.rad = 0;
      S.revive = 0;
      S.reviveStart = 0;
      m = "Організатор воскресив тебе";
    } else if (c.w === "ach") {
      const r = achGive(c.x);
      if (r.e) return r;
      m = r.ok;
    } else return { e: "Невідома команда" };
    S.used.push(key);
    log(m);
    findTone();
    save();
    draw();
    return { ok: m };
  }
  if (c.t === "M") {
    const r = mapTake(c);
    if (r === "bad") return { e: "Мапу пошкоджено" };
    if (r === "old") return { ok: "У тебе вже ця або новіша мапа" };
    log("Мапу полігону оновлено");
    return { ok: `Мапу завантажено: будинків ${S.map.b.length}, міток ${S.map.k.length}` };
  }
  if (c.t === "R") {
    const key = "CMD:" + c.n;
    if (S.used.includes(key)) return { e: "Цей код уже використано на цьому телефоні" };
    let m;
    if (c.r === "lead") {
      const f = FACS[+c.f];
      if (!f || f === "Вільні") return { e: "Невідома фракція" };
      S.faction = f;
      S.leader = f;
      S.deputy = "";
      const ks = ksInit(f, Math.floor(+c.k) || 0);
      m =
        "Ти — лідер фракції " +
        f +
        (f === "МСОП" ? " і торговець\nВнизу з'явилися вкладки «Фракція» й «Торгівля»" : "\nВнизу з'явилася вкладка «Фракція»") +
        (ks ? `\n${ksName(f)}: ${ks} ₴` : "");
    } else if (c.r === "trader") {
      S.trader = true;
      m = "Ти — торговець. Твоя вкладка «Торгівля» унизу екрана";
      cart = [];
      drawPrice();
      drawGoods();
    } else if (c.r === "plain") {
      S.leader = "";
      S.deputy = "";
      S.trader = false;
      m = "Ти знову звичайний гравець";
    } else return { e: "Невідома роль" };
    S.used.push(key);
    log(m.split("\n")[0]);
    findTone();
    save();
    draw();
    if (c.r === "lead") {
      tab("lead");
      const j = $("joinCard");
      j.hidden = false;
      j.style.borderLeftColor = "var(--ok)";
      j.innerHTML = `<b style="font:500 18px var(--fh, Oswald),sans-serif;color:var(--ok)">✓ Ти лідер фракції ${esc(S.leader)}</b><div class="note">Тепер можеш приймати новачків, роздавати мапу й завданняи. Цей екран завжди є внизу, у вкладці «Фракція».${S.leader === "МСОП" ? " Ти ще й торговець: поруч є вкладка «Торгівля»." : ""}</div>`;
    }
    if (c.r === "trader") {
      trTab("sell");
      tab("trade");
    }
    return { ok: m };
  }
  return { e: "Невідома команда" };
}
