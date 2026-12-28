// Run after both builds. Like tests/look/shots.mjs, accepts PLAYWRIGHT as a module path.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
const { chromium } = await import(process.env.PLAYWRIGHT || "playwright");
const root = fileURLToPath(new URL("../", import.meta.url));
const browser = await chromium.launch();
const origin = "http://localhost:8766";
const key = "kpk-mars-demo", snap = "kpk-sim-snap";
const legacy = { prof: { cs: "Тест", locked: true }, bal: 777, hp: 63, faction: "Воля", extra: "keep" };
const errors = [];
try {
  const page = await browser.newPage({ serviceWorkers: "block", viewport: { width: 360, height: 707 } });
  page.setDefaultTimeout(5000);
  page.on("pageerror", e => errors.push(e.message));
  page.on("dialog", d => d.dismiss());
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    const path = resolve(root, "." + url.pathname);
    if (url.origin !== origin || !path.startsWith(root) || !existsSync(path)) return route.abort();
    return route.fulfill({ path });
  });
  await page.goto(origin + "/index.html");
  await page.locator("#rgNext").waitFor();
  const read = k => page.evaluate(k => localStorage.getItem(k), k);
  async function open(raw, backup = null, preview = false) {
    await page.evaluate(([key, raw, snap, backup]) => {
      localStorage.clear();
      localStorage.setItem(key, raw);
      if (backup !== null) localStorage.setItem(snap, backup);
      Storage.prototype.setItem = () => {};
    }, [key, raw, snap, backup]);
    await page.goto(origin + (preview ? "/preview/index.html" : "/index.html"));
  }
  const corrupt = '{"bal":500,';
  const sim = JSON.stringify({ ...legacy, sim: true, saveVersion: 1, bal: 3000 });
  for (const [raw, backup, preview] of [
    [JSON.stringify({ ...legacy, sim: "false" })], [sim, sim], ['{"saveVersion":1,"prof":{},"sim":false}'], ['{"prof":{"locked":"false"}}'],
    ['{"quests":{"Q1":null}}'], ['{"outs":[{}]}'], ['{"ev":[{}]}'], ['{"simBackup":"true"}'],
    [corrupt], ["null"], ["[]"], ["{}"], ['{"log":{}}'], ['{"log":[null]}'], ['{"bal":"500"}'],
    ['{"saveVersion":2,"bal":100}'], [sim, corrupt], [sim], ["", null, true],
  ]) {
    await open(raw, backup, preview);
    await page.locator("#retrySave").waitFor();
    assert.equal(await read(key), raw);
    assert.equal(await read(snap), backup ?? null);
  }
  await open(corrupt);
  await page.waitForTimeout(2200);
  assert.equal(await read(key), corrupt);
  for (const [width, height] of [[320, 568], [740, 360]]) {
    await page.setViewportSize({ width, height });
    await page.locator("#retrySave").scrollIntoViewIfNeeded();
    assert.ok(await page.locator("#saveRecovery").evaluate(e => e.scrollWidth <= e.clientWidth));
    if (process.env.KPK_TEST_OUT) await page.screenshot({ path: process.env.KPK_TEST_OUT + "/recovery-" + width + ".png" });
  }
  await page.setViewportSize({width:360,height:707});
  await page.evaluate(([k, data]) => localStorage.setItem(k, JSON.stringify(data)), [key, legacy]);
  await Promise.all([page.waitForEvent("load"), page.locator("#retrySave").click()]);
  await page.waitForFunction(k => JSON.parse(localStorage.getItem(k)).saveVersion === 1, key);
  const restored = JSON.parse(await read(key));
  assert.equal(restored.bal, 777);
  assert.equal(restored.extra, "keep");
  assert.equal(restored.prof.reg, true);
  assert.deepEqual(restored.log, []);
  // Regression for v6 sensor catch-up after closing the app inside a radiation zone.
  await page.clock.setFixedTime(new Date("2026-06-20T12:00:00Z"));
  const [now, midnight] = await page.evaluate(() => [Date.now() / 1000, new Date().setHours(0, 0, 0, 0) / 1000]);
  await open(JSON.stringify({ ...legacy, place: "radWeak", sensAuto: true, sensHist: true,
    game: { st: "run", id: "auto", a: midnight, p: 0, q: 0 }, t: now - midnight - 60 }));
  await page.waitForFunction(k => JSON.parse(localStorage.getItem(k)).saveVersion === 1, key);
  await page.waitForFunction(([k, t]) => JSON.parse(localStorage.getItem(k)).t === t, [key, now - midnight]);
  const resumed = JSON.parse(await read(key));
  assert.ok(resumed.rad >= 29 && resumed.rad <= 31, "missing closed-app radiation dose: " + resumed.rad);
  assert.equal(resumed.sensHist, true);
  assert.equal(resumed.place, "clear");
  await open(sim, JSON.stringify(legacy));
  const live = JSON.parse(await read(key));
  assert.equal(live.sim, false);
  assert.equal(live.bal, 777);
  assert.equal(await read(snap), null);
  await open(JSON.stringify({ ...legacy, sim: true }));
  assert.equal(JSON.parse(await read(key)).sim, false);
  assert.equal(JSON.parse(await read("kpk-sim-orphan")).bal, 777);
  await page.addInitScript(() => {
    const get = Storage.prototype.getItem, set = Storage.prototype.setItem;
    Storage.prototype.getItem = function(k) {
      if (k === "kpk-mars-demo" && location.search === "?denied") throw new DOMException("denied","SecurityError");
      return get.call(this, k);
    };
    Storage.prototype.setItem = function(k,v) {
      if (k === "kpk-mars-demo" && location.search === "?full") {
        window.writeAttempts = (window.writeAttempts || 0) + 1;
        if (!JSON.parse(v).sim) throw new DOMException("full","QuotaExceededError");
      }
      set.call(this,k,v);
    };
  });
  await page.evaluate(([k,s,raw,b]) => {
    localStorage.setItem(k,raw);
    localStorage.setItem(s,b);
    Storage.prototype.setItem=()=>{};
  },[key,snap,sim,JSON.stringify(legacy)]);
  await page.goto(origin + "/index.html?full");
  await page.locator("#retrySave").waitFor();
  await page.waitForTimeout(1500);
  assert.equal(await page.evaluate(() => window.writeAttempts), 1);
  assert.equal(await read(snap), JSON.stringify(legacy));
  assert.equal(await read(key), sim);
  await page.goto(origin + "/index.html?denied");
  await page.locator("#retrySave").waitFor();
  assert.equal(await read(snap), JSON.stringify(legacy));
  assert.deepEqual(errors, []);
  console.log("Save recovery, legacy upgrade, preview and simulator checks passed");
} finally {
  await browser.close();
}
