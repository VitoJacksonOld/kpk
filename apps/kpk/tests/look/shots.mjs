// Знімки всіх екранів показової версії: node tests/look/shots.mjs <адреса> <тека> [ширина висота]
// Порівняння двох тек: python3 tests/look/compare.py <еталон> <нове>
import fs from "node:fs";
import { chromium } from "playwright";
const [url, out, W = 360, H = 707] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch();
const c = await b.newContext({ viewport: { width: +W, height: +H }, hasTouch: true, isMobile: true, serviceWorkers: "block" });
const p = await c.newPage();
const errs = [];
p.on("pageerror", e => errs.push("помилка: " + e.message));
p.on("response", r => r.status() >= 400 && r.url().startsWith(new URL(url).origin) && errs.push(r.status() + " " + r.url()));
if (process.env.KPK_LOOK_ROOT) {
  const { resolve, sep } = await import("node:path");
  const root = resolve(process.env.KPK_LOOK_ROOT);
  await p.route("**/*", r => {
    const u = new URL(r.request().url());
    const path = resolve(root, "." + decodeURIComponent(u.pathname));
    if (u.origin !== new URL(url).origin || !path.startsWith(root + sep)) return r.abort();
    return fs.existsSync(path) ? r.fulfill({path}) : r.fulfill({status: 404, body: ""});
  });
} else await p.route("**/*", r => new URL(r.request().url()).origin === new URL(url).origin ? r.continue() : r.abort());
await p.clock.setFixedTime(new Date("2026-06-20T14:30:00"));
await p.addInitScript(() => {
  localStorage.setItem("kpk-mars-id", "K7F2A");
  navigator.getBattery = async () => ({ level: 0.64, charging: false, addEventListener() {} });
});
await p.goto(url);
await p.addStyleTag({ content: "*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}" });
await p.waitForTimeout(700);
let n = 0;
const shot = async name => {
  await p.evaluate(async () => {
    document.activeElement?.blur();
    document.querySelectorAll("svg").forEach(g => (g.pauseAnimations?.(), g.setCurrentTime?.(0)));
    await Promise.all([...document.images].map(i => i.decode().catch(() => {})));
  });
  await p.waitForTimeout(90);
  await p.screenshot({ path: `${out}/${String(n++).padStart(2, "0")}-${name}.png` });
};
const ev = (f, a) => p.evaluate(f, a);
const strip = t => ev(t => [...document.querySelectorAll("#probe button")].find(b => b.textContent === t).click(), t);
const tab = v => ev(v => __kpk.tab(v), v);
const FAC = ["Вільні", "Привид", "Х.І.М.І.К.", "Бандити", "Долг", "Воля", "МСОП"];
await strip("Звичайний");
for (const f of FAC) {
  await strip(f);
  await shot("home-" + f);
  for (const v of ["more", "money", "map"]) {
    await tab(v);
    await shot(v + "-" + f);
  }
  await tab("state");
}
await strip("Звичайний");
for (const v of ["journal", "notes", "set", "card", "rate", "ach", "profedit", "events", "svc", "find"]) {
  await tab(v);
  await shot(v);
  await ev(v => (document.getElementById("v-" + v).scrollTop = 9999), v);
  await shot(v + "-end");
}
await ev(() => { __kpk.tab("journal"); document.querySelector("[data-q=Q1]").click(); });
await shot("quest");
await ev(() => { __kpk.tab("notes"); document.querySelector("#nItems button").click(); });
await shot("note");
for (const k of ["suit", "hp"]) {
  await ev(k => { __kpk.tab("state"); document.querySelector(`[data-hist=${k}]`).click(); }, k);
  await shot("hist-" + k);
}
for (const s of ["Поранений", "Викид", "Лідер Бандитів", "Торговець"]) { await strip(s); await shot("home-" + s); }
for (const t of ["sell", "cash", "price"]) { await ev(t => { __kpk.tab("trade"); document.querySelector(`[data-tt=${t}]`).click(); }, t); await shot("trade-" + t); }
await strip("Лідер Бандитів");
await tab("lead");
await shot("lead");
await ev(() => (document.getElementById("v-lead").scrollTop = 9999));
await shot("lead-end");
await ev(() => document.getElementById("ldOrd").click());
await shot("order");
await ev(() => { document.getElementById("ordNo").click(); document.querySelector("[data-rw]").click(); });
await shot("reward");
await ev(() => { document.querySelector("[data-kw]").click(); document.getElementById("kwGo").click(); });
await shot("paid");
await ev(() => document.getElementById("pdOk").click());
await strip("Звичайний");
await ev(() => { __kpk.S.tac = 1; __kpk.tab("state"); });
await shot("tactical");
await ev(() => { __kpk.S.tac = 0; __kpk.tab("state"); document.getElementById("homeId").click(); });
await shot("my-qr");
await ev(() => { document.getElementById("mrkOk").click(); document.getElementById("killed").click(); });
await shot("kill-ask");
await ev(() => { document.getElementById("killNo").click(); __kpk.S.suit = null; __kpk.draw(); });
await shot("no-suit");
await ev(() => { Object.assign(__kpk.S, { dead: true, zombie: false, why: "Убитий у бою" }); __kpk.draw(); });
await shot("dead");
await ev(() => { __kpk.S.zombie = true; __kpk.draw(); });
await shot("zombie");
await ev(() => { Object.assign(__kpk.S, { zombie: false, reviveStart: 1, revive: 300 }); __kpk.draw(); });
await shot("reviving");
await strip("Звичайний");
await ev(() => { __kpk.S.reviveStart = 0; __kpk.S.revive = 0; __kpk.draw(); document.getElementById("ntBell").click(); });
await shot("notices");
await ev(() => document.querySelector("[data-shx]").click());
await strip("Реєстрація");
await shot("reg-1");
await ev(() => document.getElementById("rgNext").click());
await shot("reg-2");
await b.close();
console.log(`${n} знімків`, errs.length ? [...new Set(errs)].join("\n") : "без помилок");
if (n < 74 || errs.length) process.exitCode = 1;
