// Перевірка Code.gs без Google: node server/Code.test.cjs
const fs = require("fs"),
  vm = require("vm"),
  crypto = require("crypto"),
  assert = require("assert");
const props = { GAME_KEY: "k" },
  cache = {},
  sheets = {};
let reads = 0;
const mkSheet = name => {
  const d = [];
  let max = 1000;
  return {
    d,
    getLastRow: () => d.length,
    getLastColumn: () => (d[0] || []).length,
    getMaxRows: () => max,
    insertRowsAfter: (_, n) => (max += n),
    setFrozenRows() {},
    hideColumns() {},
    appendRow: r => d.push(r),
    getRange: (r, c, h = 1, w = 1) => {
      const o = {
        getValues: () => Array.from({ length: h }, (_, i) => Array.from({ length: w }, (_, j) => (d[r - 1 + i] || [])[c - 1 + j])),
        getValue: () => d[r - 1][c - 1],
        setValues: v => (assert(r - 1 + h <= max), v.forEach((x, i) => (d[r - 1 + i] = x)), o),
        createTextFinder: t => ({
          matchEntireCell: () => ({
            findNext: () => {
              const i = d.findIndex((x, i) => i && x[0] === t);
              return i < 0 ? null : { getRow: () => i + 1 };
            },
          }),
        }),
      };
      ["setFontWeight", "setBackground", "setFontColor", "clearContent"].forEach(k => (o[k] = () => o));
      return o;
    },
  };
};
const G = {
  LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
  PropertiesService: {
    getScriptProperties: () => ({
      getProperty: k => (reads++, props[k] ?? null),
      setProperty: (k, v) => (props[k] = v),
      deleteProperty: k => delete props[k],
    }),
  },
  CacheService: { getScriptCache: () => ({ get: k => cache[k] ?? null, put: (k, v) => (cache[k] = v) }) },
  SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: n => sheets[n] || null, insertSheet: n => (sheets[n] = mkSheet(n)) }) },
  Utilities: {
    Charset: {},
    newBlob: s => ({ getBytes: () => Buffer.from(s) }),
    computeHmacSha256Signature: (m, k) => [...crypto.createHmac("sha256", k).update(m).digest()],
  },
  ContentService: { MimeType: {}, createTextOutput: t => ({ setMimeType: () => JSON.parse(t) }) },
  Date,
};
vm.createContext(G);
vm.runInContext(fs.readFileSync(__dirname + "/Code.gs", "utf8"), G);
const sign = (id, d) =>
  crypto
    .createHmac("sha256", "k")
    .update(id + "|" + JSON.stringify(d))
    .digest("hex")
    .slice(0, 16);
const post = b => G.doPost({ postData: { contents: JSON.stringify(b) } }),
  get = p => G.doGet({ parameter: p });
const rec = (type, n, d) => ({ type, id: `${type}:${n}`, game: "Г", pid: "A", ts: Date.now(), d, sig: sign(`${type}:${n}`, d) });
// записи по аркушах, повтори, чужий підпис
const L = [
  rec("money", 1, { cs: "Кіт", what: "Кому: Лис", sum: -50, at: "10:00" }),
  rec("event", 1, { cs: "Кіт", at: "10:01", text: "=1+1" }),
  rec("ach", 1, { cs: "Кіт", name: "Встиг!", perk: "", at: "10:02" }),
];
let r = post({ records: [...L, { ...L[0], id: "money:9" }] });
assert.deepEqual([r.added, r.dup, r.bad, r.accepted.length], [3, 0, 1, 3]);
r = post({ records: [L[0], rec("money", 2, { cs: "Кіт", what: "x", sum: 5, at: "10:03" })] });
assert.deepEqual([r.added, r.dup], [1, 1]);
assert.equal(sheets["Гроші"].d.length, 3);
assert.equal(sheets["Події"].d[1][5], "'=1+1");
// переказ у черзі видно одразу, хоч «порожньо» вже було в кеші; після підтвердження зникає
assert.deepEqual([...get({ cmd: 1, game: "Г", id: "B" }).cmds], []);
const raw = "MARS|PAY|A.1.50.B.0.Кіт|x";
assert(post({ cmdq: { game: "Г", pid: "B", raw }, sig: sign("cmdq:Г:B", raw) }).ok);
assert.deepEqual([...get({ cmd: 1, game: "Г", id: "B" }).cmds], [raw]);
assert(post({ ack: { game: "Г", pid: "B", raws: [raw] }, sig: sign("ack:Г:B", [raw]) }).ok);
assert.deepEqual([...get({ cmd: 1, game: "Г", id: "B" }).cmds], []);
// версії розкладу й мапи
const cfg = { v: 7 };
assert(post({ cfg, game: "Г", sig: sign("cfg:Г", cfg) }).ok);
r = get({ cmd: 1, game: "Г", id: "B" });
assert.deepEqual([r.cv, r.mv], [7, 0]);
// звичайне опитування властивостей не читає
reads = 0;
for (let i = 0; i < 100; i++) get({ cmd: 1, game: "Г", id: "B" });
assert.equal(reads, 0);
// велика пачка понад розмір аркуша
r = post({ records: Array.from({ length: 1500 }, (_, i) => rec("event", 100 + i, { cs: "Кіт", at: "11:00", text: "п" + i })) });
assert.equal(r.added, 1500);
// гравець довго без інтернету: перекази чекають усі, а коли місця нема — відмова, а не втрата
let full = null;
const sent = [];
for (let i = 1; i <= 200 && !full; i++) {
  const x = `MARS|PAY|AAAAA.${i}.50.C.0.Кіт|x`;
  r = post({ cmdq: { game: "Г", pid: "C", raw: x }, sig: sign("cmdq:Г:C", x) });
  r.ok ? sent.push(x) : (full = r.error);
}
assert(sent.length > 40, String(sent.length));
assert.match(full, /повна/);
assert.deepEqual([...get({ cmd: 1, game: "Г", id: "C" }).cmds], sent);
console.log("Code.gs: усе гаразд");
