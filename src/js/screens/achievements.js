// ---------- вкладка досягнень ----------
// три сторінки: перелік, діючі бонуси, підсумок гри з QR для організатора
let acPg = "list",
  acF = "all",
  acKey = "",
  acPKey = "";
const acOpen = new Set(),
  acNew = new Set(),
  ACT = ["list", "perk", "sum"];
const ACI = {
  Виживання: "M12 20s-7-4.500-7-10a4 4 0 0 1 7-2.500A4 4 0 0 1 19 10c0 5.500-7 10-7 10z",
  Аномалії: "M13 3L6 13h5l-1 8 7-11h-5z",
  Радіація:
    "M12 12m-2 0a2 2 0 1 0 4 0a2 2 0 1 0-4 0M9 7L6.500 3A10 10 0 0 0 2 11h5M15 7l2.500-4A10 10 0 0 1 22 11h-5M9.500 16.500L7 21a10 10 0 0 0 10 0l-2.500-4.500",
  Викиди: "M12 3v6M8 6l4 4 4-4M4 20a8 8 0 0 1 16 0M2 20h20",
  "Медицина й горілка": "M9 4h6v5h5v6h-5v5H9v-5H4V9h5z",
  Гроші: "M12 12m-9 0a9 9 0 1 0 18 0a9 9 0 1 0-18 0M10 7v10M10 12l5-5M11.500 10.500L15 17",
  Знахідки: "M6 3h9l4 4v14H6zM9 11h7M9 15h7",
  Спорядження: "M8 3L3 7l2 4 2-1v11h10V10l2 1 2-4-5-4a4 4 0 0 1-8 0z",
  "Смерть і повернення": "M4 12a8 8 0 1 0 3-6.200M4 4v5h5",
  Профіль: "M12 8m-4 0a4 4 0 1 0 8 0a4 4 0 1 0-8 0M4 21a8 8 0 0 1 16 0",
  Приховані: "M6 11h12v10H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3",
};
const acIc = g => `<span class="aic"><svg viewBox="0 0 24 24"><path d="${ACI[g] || ACI["Знахідки"]}"/></svg></span>`,
  acPc = a => {
    if (!a.pr) return 0;
    const [c, m] = a.pr();
    return Math.max(0, Math.min(1, c / m));
  };
const acProg = a => {
  const [c, m, u] = a.pr(),
    v = Math.max(0, Math.min(c, m));
  return u === "кроки" ? `крок ${v} з ${m}` : `${v} з ${m}${u ? " " + u : ""}`;
};
const acNone = a => /^Без бонусу/.test(a.p);
function acCard(a) {
  const on = S.ach[a.id],
    hid = a.hid && !on,
    off = !on && a.no && a.no();
  return `<div class="ac ${on ? "on" : off ? "off" : ""}">${on ? '<span class="aic"><svg viewBox="0 0 24 24"><path d="M5 12.500l4.500 4.500L19 7.500"/></svg></span>' : acIc(a.g)}<div class="b"><div class="h"><b>${hid ? "Прихований секрет" : a.n}</b>${on ? `<em>${acNew.has(a.id) ? '<span class="nw">НОВЕ</span> ' : ""}о ${esc(String(on))}</em>` : !hid && !off && a.pr ? `<em>${acProg(a)}</em>` : ""}</div><p>${hid ? "Умову побачиш, коли виконаєш її" : a.c}</p>${off ? '<div class="bo no">У цій грі вже не вийде</div>' : `${!on && !hid && a.pr ? `<div class="acbar"><i style="width:${Math.round(acPc(a) * 100)}%"></i></div>` : ""}${hid ? "" : acNone(a) ? '<div class="bo no">Без бонусу, але з очками в рейтингу</div>' : `<div class="bo">Бонус: ${a.p[0].toLowerCase() + a.p.slice(1)}</div>`}`}</div></div>`;
}
function acTab(t, dir) {
  acPg = t;
  ACT.forEach(x => {
    const p = $("ac-" + x);
    p.hidden = x !== t;
    p.classList.remove("trL", "trR");
    if (x === t && dir) p.classList.add(dir > 0 ? "trL" : "trR");
  });
  document.querySelectorAll("[data-at]").forEach(b => b.classList.toggle("on", b.dataset.at === t));
  $("v-ach").scrollTop = 0;
}
// при відкритті: що з'явилось відтоді, як гравець заходив сюди востаннє
function acEnter() {
  acNew.clear();
  const seen = S.achSeen || [];
  for (const id in S.ach) if (!seen.includes(id)) acNew.add(id);
  S.achSeen = Object.keys(S.ach);
  save();
  acTab("list");
  acKey = "";
  drawAch();
}
$("acTabs").onclick = e => {
  const b = e.target.closest("[data-at]");
  if (b) acTab(b.dataset.at);
};
$("acF").onclick = e => {
  const b = e.target.closest("[data-af]");
  if (!b) return;
  acF = b.dataset.af;
  document.querySelectorAll("[data-af]").forEach(x => x.classList.toggle("on", x === b));
  drawAch();
};
$("achList").onclick = e => {
  const b = e.target.closest("[data-ag]");
  if (!b) return;
  const g = b.dataset.ag;
  acOpen.has(g) ? acOpen.delete(g) : acOpen.add(g);
  drawAch();
};
function drawAch() {
  const got = ACH.filter(a => S.ach[a.id]),
    lock = ACH.filter(a => !S.ach[a.id]),
    can = lock.filter(a => !(a.no && a.no()));
  $("nGot").textContent = got.length;
  $("nLock").textContent = lock.length;
  $("acN").textContent = got.length;
  $("acOf").textContent = " з " + ACH.length;
  $("acBar").style.width = (got.length / ACH.length) * 100 + "%";
  $("acPts").textContent =
    `Кожне досягнення дає +${PTS.ach} очок у рейтингу` + (got.length ? `. У тебе вже ${(got.length * PTS.ach).toLocaleString("uk")}` : "");
  let h = "";
  if (acF === "got")
    h =
      [...got]
        .sort((a, b) => acNew.has(b.id) - acNew.has(a.id))
        .map(acCard)
        .join("") ||
      '<div class="note" style="margin-top:14px;text-align:center">Поки що жодного. Заглянь в «Усі»: там видно, що вже близько.</div>';
  else if (acF === "lock")
    h =
      [...lock]
        .sort((a, b) => !!(a.no && a.no()) - !!(b.no && b.no()) || !!a.hid - !!b.hid || acPc(b) - acPc(a))
        .map(acCard)
        .join("") || '<div class="note" style="margin-top:14px;text-align:center">Усі досягнення отримано!</div>';
  else {
    const nw = got.filter(a => acNew.has(a.id)),
      near = can
        .filter(a => !a.hid && acPc(a) > 0)
        .sort((a, b) => acPc(b) - acPc(a))
        .slice(0, 3),
      first = near.length ? near : can.filter(a => ["first", "legend", "coin"].includes(a.id));
    if (nw.length) h += '<div class="grp">Щойно отримано</div>' + nw.map(acCard).join("");
    if (first.length) h += `<div class="grp">${near.length ? "Найближчі до тебе" : "З чого почати"}</div>` + first.map(acCard).join("");
    h += '<div class="grp">Усі за темами</div>';
    for (const g of [...new Set(ACH.map(a => a.g))]) {
      const L = ACH.filter(a => a.g === g),
        n = L.filter(a => S.ach[a.id]).length,
        op = acOpen.has(g);
      h += `<button type="button" class="ag ${op ? "op" : ""} ${n === L.length ? "full" : ""}" data-ag="${g}" aria-expanded="${op}">${acIc(g)}<span class="t"><b>${g}</b><span class="acbar" style="display:block"><i style="width:${(n / L.length) * 100}%"></i></span></span><em>${n} з ${L.length}</em></button>${op ? L.map(acCard).join("") : ""}`;
    }
  }
  if (h !== acKey) {
    acKey = h;
    $("achList").innerHTML = h;
  }
  const pk = P(),
    R = [
      ["Урон від аномалій", `−${pk.anom} %`, pk.anom, "dance walker"],
      ["Урон від усього іншого", `−${pk.dmg} %`, pk.dmg, "wolf unkill"],
      ["Радіація набирається повільніше", `−${pk.rad} %`, pk.rad, "liq sci"],
      ["Радіація шкодить лише", `з ${pk.thr} %`, pk.thr > 20, "glow"],
      ["Доза від викиду", `−${pk.emi} %`, pk.emi, "made chem"],
      ["Попередження про викид", "на 30 с раніше", pk.warn, "vet"],
      ["Аптечки лікують краще", `+${pk.med} %`, pk.med, "hair medic"],
      ["Горілка", `${Math.round(5 * pk.vodka * 10) / 10} %/хв, ${pk.vodkaDur / 60} хв`, pk.vodka > 1 || pk.vodkaDur > 600, "tan cure bar"],
      ["Лікування на базі", `+${Math.round((pk.heal - 1) * 100)} %`, pk.heal > 1, "first loyal rich50"],
      ["Час відродження", mmss(pk.revive), pk.revive < REVIVE_SEC, "darwin phoenix legend"],
      ["Костюм зношується повільніше", `−${pk.wear} %`, pk.wear, "fash skin"],
      ["Ремонт костюма дешевший", `−${pk.repDisc} %`, pk.repDisc, "arch listen fix"],
      ["Час на реанімацію", mmss(pk.reanim), pk.reanim > 90, "breath"],
    ];
  const nm = (ids, f) =>
      ids
        .split(" ")
        .map(i => ACH.find(a => a.id === i))
        .filter(a => a && f(a))
        .map(a => `«${a.n}»`)
        .join(", "),
    up = R.filter(r => r[2]),
    dn = R.filter(r => !r[2]);
  const q =
    '<div class="grp" style="margin-top:0">Діють зараз</div>' +
    (up
      .map(
        ([n, v, , i]) =>
          `<div class="apk up"><div><b>${n}</b><small>За: ${nm(i, a => S.ach[a.id]) || "наукову аптечку, тимчасово"}</small></div><em>${v}</em></div>`,
      )
      .join("") || '<div class="note">Поки що жодного бонусу. Нижче видно, за що їх дають.</div>') +
    (dn.length
      ? '<div class="grp">Можна отримати</div>' +
        dn.map(([n, , , i]) => `<div class="apk"><div><b>${n}</b><small>Дає: ${nm(i, () => true)}</small></div></div>`).join("")
      : "");
  if (q !== acPKey) {
    acPKey = q;
    $("perks").innerHTML = q;
  }
}
