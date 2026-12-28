// ---------- налаштування гри (розклад викидів, пороги датчика) ----------
const TH_DEF = { aW: -72, aM: -55, aN: -42, rW: -72, rM: -60, rS: -48, bs: -65 };
const TH_LBL = {
  aW: "Аномалія слабка",
  aM: "Аномалія середня",
  aN: "Аномалія впритул",
  rW: "Радіація слабка",
  rM: "Радіація середня",
  rS: "Радіація: центр плями",
  bs: "База й укриття",
};
const TH = () => Object.assign({}, TH_DEF, (S.cfg && S.cfg.th) || {});
async function cfgFetch() {
  if (!navigator.onLine) return;
  try {
    const r = await (await fetch(`${TABLE_URL}?cfg=1&game=${encodeURIComponent(GAME)}`)).json();
    if (r.ok && r.cfg && (!S.cfg || (r.cfg.v || 0) > (S.cfg.v || 0))) {
      S.cfg = r.cfg;
      save();
      draw();
      sensPush();
    }
  } catch {}
}
setTimeout(cfgFetch, 2500);
setInterval(cfgFetch, 300000);

let gCfg = null;
function gRender() {
  gCfg = JSON.parse(JSON.stringify(S.cfg || { emis: [], th: {} }));
  gCfg.emis = gCfg.emis || [];
  gCfg.th = gCfg.th || {};
  $("gEm").innerHTML = gCfg.emis.length
    ? gCfg.emis
        .map(
          (m, i) =>
            `<div class="emr"><div><label>Викид о (година:хвилина)</label><input class="f" type="time" data-ei="${i}" data-ef="c" value="${clk(m.c !== undefined ? m.c : 720 + Math.round(m.at / 60))}"></div><div><label>Триває, хв</label><input class="f" type="number" min="1" step="1" data-ei="${i}" data-ef="on" value="${Math.round(m.on / 60)}"></div><button class="btn" data-edel="${i}" style="min-height:44px">×</button></div>`,
        )
        .join("")
    : '<div class="note">Викидів поки немає.</div>';
  const th = Object.assign({}, TH_DEF, gCfg.th);
  $("gTh").innerHTML = Object.keys(TH_DEF)
    .map(k => `<div><label>${TH_LBL[k]}</label><input class="f" type="number" step="1" data-th="${k}" value="${th[k]}"></div>`)
    .join("");
  $("gAch").innerHTML = '<option value="">Досягнення…</option>' + ACH.map(a => `<option value="${a.id}">${a.n}</option>`).join("");
  $("gRoles").innerHTML = ROLES.map(
    (r, i) =>
      `<div class="emr" style="grid-template-columns:1fr auto auto"><div style="align-self:center">${r.n}</div><button class="btn" data-rcopy="${i}" style="min-height:40px">Копіювати</button><button class="btn" data-rqr="${i}" style="min-height:40px">QR</button></div>`,
  ).join("");
  ksCfgDraw();
  drawGame();
}
function gRead() {
  document.querySelectorAll("[data-ei]").forEach(i => {
    const m = gCfg.emis[+i.dataset.ei];
    if (!m) return;
    if (i.dataset.ef === "c") {
      const [hh, mm] = (i.value || "12:00").split(":");
      m.c = +hh * 60 + +mm;
      delete m.at;
    } else m.on = Math.max(1, Math.round(+i.value || 1)) * 60;
  });
  document.querySelectorAll("input[data-th]").forEach(i => {
    gCfg.th[i.dataset.th] = Math.round(+i.value);
  });
}
$("gEm").onclick = e => {
  const b = e.target.closest("[data-edel]");
  if (!b) return;
  gRead();
  gCfg.emis.splice(+b.dataset.edel, 1);
  const keep = gCfg;
  gRenderKeep(keep);
  gAuto();
};
function gRenderKeep(c) {
  const s = S.cfg;
  S.cfg = c;
  gRender();
  S.cfg = s;
}
$("gEmAdd").onclick = () => {
  gRead();
  const last = gCfg.emis.length ? Math.max(...gCfg.emis.map(m => m.c || 0)) : 690;
  gCfg.emis.push({ c: Math.min(1439, last + 30), on: 600 });
  gRenderKeep(gCfg);
  gAuto();
};
function gAuto() {
  gRead();
  gCfg.gid = GAME;
  gCfg.v = Date.now();
  S.cfg = JSON.parse(JSON.stringify(gCfg));
  S.emiDone = {};
  save();
  drawGame();
  sensPush();
  $("gPubMsg").textContent = "Збережено на цьому КПК. Не забудь «Опублікувати гравцям».";
}
$("gEm").onchange = gAuto;
$("gTh").onchange = gAuto;
function gSaveCfg() {
  gRead();
  gCfg.emis.sort((a, b) => (a.c || 0) - (b.c || 0));
  gCfg.gid = GAME;
  gCfg.v = Date.now();
  S.cfg = JSON.parse(JSON.stringify(gCfg));
  S.emiDone = {};
  save();
  draw();
  gRender();
  sensPush();
}
$("gSave").onclick = () => {
  gSaveCfg();
  $("gPubMsg").textContent = "Збережено на цьому КПК. Щоб гравці отримали розклад і пороги, натисни «Опублікувати гравцям».";
};
$("gPub").onclick = async () => {
  gSaveCfg();
  const m = $("gPubMsg"),
    key = GAME_KEY;
  if (!navigator.onLine) return (m.textContent = "Немає інтернету. Збережено лише тут, опублікуй, коли з'явиться зв'язок.");
  m.textContent = "Публікую…";
  try {
    const cfg = S.cfg,
      game = GAME,
      sig = await hmac16(key, "cfg:" + game + "|" + JSON.stringify(cfg));
    await fetch(TABLE_URL, { method: "POST", body: JSON.stringify({ cfg, game, sig }) });
    const r = await (await fetch(`${TABLE_URL}?cfg=1&game=${encodeURIComponent(game)}&t=${Date.now()}`)).json();
    m.textContent =
      r.ok && r.cfg && r.cfg.v === cfg.v
        ? ((S.pubV = cfg.v),
          save(),
          drawGame(),
          "Опубліковано. Гравці отримають при наступному завантаженні матеріалів або коли відкриють КПК з інтернетом.")
        : "Не підтвердилось: у таблиці стара версія. Перевір, що скрипт Google оновлено (див. інструкцію) і ключ гри правильний.";
  } catch {
    m.textContent = "Не вдалося зв'язатися зі скриптом Google.";
  }
};

function drawGame() {
  const org = isOrg();
  $("navGame").hidden = !org;
  {
    const sl =
      org && !(S.sim && (S.leader || S.trader))
        ? ["game"]
        : S.leader === "МСОП"
          ? ["lead", "trade"]
          : S.trader
            ? ["trade"]
            : cmdFac()
              ? ["lead"]
              : ["journal"]; // друга вкладка залежить від ролі, решта — у «Ще»
    for (const [k, b, r] of [
      ["game", "navGame"],
      ["trade", "navTrade", "trRow"],
      ["lead", "navLead", "leadRow"],
      ["journal", "navJrn", "jrnRow"],
    ]) {
      $(b).hidden = !sl.includes(k);
      if (k === "game") continue;
      if (sl.includes(k)) delete PARENT[k];
      else PARENT[k] = k === "trade" ? "game" : "more";
      $(r).hidden = sl.includes(k) || (k === "lead" && !cmdFac());
    }
    $("trBack").hidden = sl.includes("trade");
    $("trBack").dataset.go = org ? "game" : "more";
    $("jBack").hidden = sl.includes("journal");
    document.querySelector("#v-lead .backbar").hidden = sl.includes("lead");
  }
  const tr = $("trRow"),
    okTr = isTr() || org;
  tr.disabled = !okTr;
  tr.classList.toggle("lock", !okTr);
  txt("trSs", okTr ? "Оплата, виплати, ремонт, завдання" : "Недоступно: лише для торговців");
  $("gbar").hidden = true;
  const sv = $("svcSt");
  if (sv) sv.textContent = org ? "Ти увійшов як організатор." : "Доступ лише за паролем організатора.";
  if (cur !== "game" || !org) return;
  const d = new Date(),
    ns = d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds(),
    em = ((S.cfg && S.cfg.emis) || [])
      .filter(m => m.c !== undefined)
      .map(m => ({ s: m.c * 60, on: m.on }))
      .sort((a, b) => a.s - b.s);
  const nx = em.find(m => m.s + m.on > ns);
  txt(
    "gSt",
    nx
      ? nx.s <= ns
        ? "Викид іде (до " + clk(Math.round((nx.s + nx.on) / 60)) + ")"
        : "о " + clk(nx.s / 60) + ", триває " + Math.round(nx.on / 60) + " хв"
      : em.length
        ? "Сьогодні викидів більше немає"
        : "Викидів не задано",
  );
  txt(
    "gTm",
    "Зараз " +
      d.toLocaleTimeString("uk-UA", { hour: "2-digit", minute: "2-digit" }) +
      " · викидів: " +
      em.length +
      (S.cfg ? (S.pubV === S.cfg.v ? " · опубліковано гравцям ✓" : " · ще НЕ опубліковано") : ""),
  );
}
