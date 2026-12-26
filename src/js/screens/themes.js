const THEMES = [
  { id: "std", n: "Класика", c: "" },
  { id: "les", n: "Сосновий ліс", c: "#9ccc4f", f: "Вільні", bg: "linear-gradient(#1a1208,#0c0905)" },
  { id: "prip", n: "Прип'ять", c: "#ff8a3d", f: "Вільні", bg: "linear-gradient(#1a1208,#0c0905)" },
  { id: "duga", n: "Дуга", c: "#e5533d", f: "Вільні", bg: "linear-gradient(#1a1208,#0c0905)" },
  { id: "orb", n: "Артефакт", c: "#4fc3f7", f: "Вільні", bg: "linear-gradient(#1a1208,#0c0905)" },
  { id: "azs", n: "АТП", c: "#ff6fa8", f: "Вільні", bg: "linear-gradient(#1a1208,#0c0905)" },
  { id: "vilni", n: "Вільні", c: "#f0902a", f: "Вільні", bg: "linear-gradient(#1a1208,#0c0905)" },
  { id: "ghost", n: "Привиди", c: "#3a8dff", f: "Привид", bg: "linear-gradient(#06142e,#040b1a)" },
  { id: "chem", n: "Х.І.М.І.К.", c: "#e0332a", f: "Х.І.М.І.К.", bg: "linear-gradient(#240808,#120404)" },
  { id: "dolg", n: "Долг", c: "#e0392b", f: "Долг", bg: "linear-gradient(#260909,#130505)" },
  { id: "volya", n: "Воля", c: "#5fd04a", f: "Воля", bg: "linear-gradient(#0b2210,#061209)" },
];
// фото тем: шапка, архів, низ «Ще» і рядки меню (журнал, рейтинг, досягнення, детектор, оформлення, профіль, торгівля)
const themeArt = id =>
  Object.fromEntries(["hero", "mhero", "bot", "rj", "rr", "ra", "rd", "rt", "rp", "rs"].map(k => [k, `img/themes/${id}/${k}.webp`]));
const ART = {
  les: themeArt("les"),
  prip: themeArt("prip"),
  duga: themeArt("duga"),
  vilni: themeArt("vilni"),
  orb: themeArt("orb"),
  azs: themeArt("azs"),
};
// теми фракцій: фото й емблема
const EMB = {
  dolg: "img/themes/dolg.webp",
  volya: "img/themes/volya.webp",
  ghost: "img/themes/ghost-emblem.webp",
  chem: "img/themes/chem-emblem.webp",
};
const themePic = id =>
  ART[id]
    ? ART[id].hero
    : { dolg: "img/themes/dolg.webp", volya: "img/themes/volya.webp", ghost: "img/themes/ghost.webp", chem: "img/themes/chem.webp" }[id];
const SHARED_TH = ["vilni", "orb", "azs", "prip", "duga", "les"];
const themesFor = () => THEMES.filter(t => !t.f || t.f === S.faction || SHARED_TH.includes(t.id));
function drawThemes() {
  const g = $("thGrid");
  if (!g) return;
  g.innerHTML = themesFor()
    .map(
      t =>
        `<button class="${(S.theme || "std") === t.id ? "on" : ""}${t.f ? " fth" : ""}" data-th="${t.id}" style="${t.id === "std" ? "" : "background-image:url(" + themePic(t.id) + ")"}"><span>${t.n}</span>${t.c ? `<i style="background:${t.c}"></i>` : ""}</button>`,
    )
    .join("");
  const th = themesFor().find(t => t.id === (S.theme || "std")) || THEMES[0];
  $("mTheme").textContent = th.n;
}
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
function phSync() {
  const v = $("v-state"),
    m = $("pCard");
  if (!v || !m || !m.offsetParent) return;
  const h = m.getBoundingClientRect().bottom - v.getBoundingClientRect().top + v.scrollTop;
  if (h > 0) v.style.setProperty("--phH", Math.round(h) + "px");
}
try {
  const ro = new ResizeObserver(phSync);
  ro.observe($("v-state"));
  ro.observe($("pCard"));
  window.addEventListener("resize", phSync);
  setInterval(phSync, 1500);
} catch (e) {}
// відео теми: перше завантаження з мережі, далі з кешу телефона (працює без інтернету); не вдалося → лишається фото
const TH_VID = { orb: "media/orb.mp4", duga: "media/duga.mp4" },
  thVid = {};
async function thVidGet(f) {
  if (thVid[f]) return thVid[f];
  let r = null,
    c = null;
  try {
    c = await caches.open("kpk-media");
    r = await c.match(f);
  } catch {}
  if (!r) {
    r = await fetch(f);
    if (!r.ok) throw 0;
    try {
      await c.put(f, r.clone());
    } catch {}
  }
  return (thVid[f] = URL.createObjectURL(await r.blob()));
}
function bkVideo() {
  const v = $("bkVid"),
    c = $("pCard");
  if (!v || !c) return;
  const f = S.simple ? "" : TH_VID[S.theme] || "",
    off = () => {
      v.pause();
      v.hidden = true;
      c.classList.remove("hasv");
    };
  if (!f) {
    v.dataset.f = "";
    return off();
  }
  if (v.dataset.f === f) {
    if (!v.hidden) v.play().catch(() => {});
    return;
  }
  off();
  v.dataset.f = f;
  v.onerror = off;
  thVidGet(f)
    .then(u => {
      if (v.dataset.f !== f) return;
      v.src = u;
      v.hidden = false;
      c.classList.add("hasv");
      v.play().catch(() => {});
    })
    .catch(() => {
      if (v.dataset.f === f) v.dataset.f = "";
    });
}
document.addEventListener("visibilitychange", () => {
  const v = $("bkVid");
  if (v && !v.hidden) {
    if (document.hidden) v.pause();
    else v.play().catch(() => {});
  }
});
function applyTheme() {
  const s = $("scr"),
    t = themesFor().find(x => x.id === S.theme) || THEMES[0];
  s.classList.remove("fthm", "dthm", "dp", "db", "tw");
  s.classList.toggle("simple", !!S.simple);
  $("simpleBtn").textContent = S.simple ? "Простий вигляд: увімкнено (без фото й текстур)" : "Простий вигляд: вимкнено";
  s.style.removeProperty("--emb");
  ["--pHero", "--pMHero", "--rJ", "--rR", "--rA", "--rD", "--rT", "--rP", "--rS", "--pBot", "--har", "--bsz", "--bpx", "--bpxp"].forEach(
    k => s.style.removeProperty(k),
  );
  if (t.id === "std") {
    bkVideo();
    s.classList.remove("th");
    ["--thimg", "--or", "--or2", "--orbg"].forEach(k => s.style.removeProperty(k));
    return;
  }
  const c = t.c,
    n = parseInt(c.slice(1), 16),
    mx = v => Math.round(v + (255 - v) * 0.3);
  s.classList.add("th");
  if (SHARED_TH.includes(t.id)) {
    const D = ART[t.id];
    s.classList.add("dthm");
    const set = (k, v) => s.style.setProperty(k, "url(" + v + ")");
    set("--pHero", D.hero);
    set("--pMHero", D.mhero);
    ["J", "R", "A", "D", "T", "P", "S"].forEach(x => set("--r" + x, D["r" + x.toLowerCase()]));
    ["--bt", "--mhp", "--bfade"].forEach(k => s.style.removeProperty(k));
    if (t.id === "azs") {
      s.style.setProperty("--bt", "58px");
      s.style.setProperty("--mhp", "50%");
      s.style.setProperty("--bfade", "16%");
    }
    s.style.setProperty("--bpxp", { vilni: "50%", orb: "38%", azs: "55%", prip: "40%", duga: "50%", les: "22%" }[t.id]);
    s.classList.add("tw");
    s.style.setProperty("--har", 16 / 9);
    s.style.setProperty("--bsz", "100%");
    s.style.setProperty("--bpx", "50%");
    if (t.id === "vilni") {
      s.classList.add("db");
      set("--pBot", D.bot);
    } else if (t.id !== "duga") {
      s.classList.add("dp");
      set("--pBot", t.id === "azs" ? D.hero : D.bot);
    }
  }
  s.style.setProperty("--thimg", t.bg);
  if (!SHARED_TH.includes(t.id)) {
    s.classList.add("fthm");
    s.style.setProperty("--emb", "url(" + EMB[t.id] + ")");
  }
  if (S.simple) s.classList.remove("dthm", "dp", "db", "fthm");
  heroFit();
  bkVideo();
  s.style.setProperty("--or", c);
  s.style.setProperty("--or2", "rgb(" + [n >> 16, (n >> 8) & 255, n & 255].map(mx) + ")");
  s.style.setProperty("--orbg", c + "22");
}
const FOCUS = {
  les: [0.26, 0.08, 0.1],
  prip: [0.33, 0.14, 0.17],
  duga: [0.47, 0.2, 0.4],
  vilni: [0.22, 0.09, 0.12],
  orb: [0.4, 0.08, 0.11],
  azs: [0.7, 0, 0],
};
function heroFit() {
  const s = $("scr"),
    f = s.classList.contains("dthm") && FOCUS[S.theme];
  if (!f) return;
  const top = (W, H, y) => {
    const w = Math.max(W, (H * 16) / 9),
      h = (w * 9) / 16;
    return [w, -Math.max(0, Math.min(h - H, y * h))];
  };
  for (const c of [$("pCard"), $("mCard")])
    if (c.clientWidth) {
      const W = c.clientWidth,
        w = Math.max(W, (c.clientHeight * 16) / 9);
      c.style.setProperty("--cw", w + "px");
      c.style.setProperty("--cx", Math.max(W - w, Math.min(0, W * 0.56 - w * f[0])) + "px");
    }
  const q = document.querySelector("#v-more>.hero");
  if (q.clientWidth) {
    const W = q.clientWidth,
      [w, y] = top(W, q.clientHeight, f[2]),
      x = Math.max(0, W * 0.74 - w * f[0]);
    for (const [k, v] of [
      ["--mw", w],
      ["--my", y],
      ["--mx", x],
      ["--mx0", x + 2],
      ["--mx1", Math.max(x + 70, W * 0.55)],
    ])
      q.style.setProperty(k, v + "px");
  }
  for (const id of ["v-notes"]) {
    const v = $(id),
      h = v.querySelector(".hero");
    if (h && h.offsetHeight) v.style.setProperty("--bt", h.offsetHeight + "px");
  }
}
if (window.ResizeObserver) {
  const o = new ResizeObserver(() => heroFit());
  [$("pCard"), $("mCard"), document.querySelector("#v-more>.hero"), document.querySelector("#v-notes .hero")].forEach(e => o.observe(e));
}
