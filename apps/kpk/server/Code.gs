/**
 * КПК «Марс» — приймач даних у Google-таблицю.
 *
 * КПК надсилає пакети записів (POST, JSON). Скрипт:
 *  - перевіряє підпис кожного запису ключем гри (GAME_KEY у властивостях скрипта);
 *  - відкидає повтори (кожен запис має унікальний rid);
 *  - розкладає записи по аркушах: Гравці, Досягнення, Події, Гроші;
 *  - віддає топ гравців за очками: GET …/exec?top=20&game=МАРС-5.
 *
 * Аркуш «Гравці» — по одному рядку на гравця в кожній грі: новіший підсумок
 * замінює старіший. Решта аркушів — журнали, записи лише додаються.
 *
 * Встановлення: див. покрокову інструкцію. Коротко:
 *  1) Розширення → Apps Script → вставити цей код → Зберегти.
 *  2) Налаштування проєкту → Властивості скрипта → GAME_KEY = ваш ключ гри.
 *  3) Розгорнути → Нове розгортання → Веб-додаток → «Виконувати як: я»,
 *     «Доступ: усі» → скопіювати URL і вставити в КПК.
 */

// ID таблиці: частина посилання між /d/ і /edit.
// Потрібен, якщо скрипт створено на script.google.com, а не через «Розширення → Apps Script».
const SHEET_ID = 'ВСТАВ_ID_ТАБЛИЦІ';

function ss_() {
  return /^ВСТАВ/.test(SHEET_ID) ? SpreadsheetApp.getActiveSpreadsheet() : SpreadsheetApp.openById(SHEET_ID);
}

const SHEETS = {
  player: { name: 'Гравці', head: ['rid', 'Гра', 'ID', 'Позивний', 'Фракція', 'Спеціалізація', 'Час живим', 'Смертей', 'Піднімали напарники', 'Зароблено', 'Баланс', 'Досягнень', 'Завдань', 'Записів', 'Костюм', 'Вижив викидів', 'Очки', 'Оновлено'] },
  ach:    { name: 'Досягнення', head: ['rid', 'Гра', 'ID', 'Позивний', 'Досягнення', 'Бонус', 'Отримано (ігровий час)', 'Записано'] },
  event:  { name: 'Події', head: ['rid', 'Гра', 'ID', 'Позивний', 'Час', 'Подія', 'Записано'] },
  money:  { name: 'Гроші', head: ['rid', 'Гра', 'ID', 'Позивний', 'Операція', 'Сума, ₴', 'Час', 'Записано'] },
};

// ---------- рейтинг ----------
// Очки рахує таблиця, а не КПК. Ті самі коефіцієнти, що PTS у КПК:
// година живим +50, завдання +100, пережитий викид +75, досягнення +100, запис +20,
// смерть −25 (під викидом −50).
const PTS = { hour: 50, quest: 100, emission: 75, ach: 100, note: 20, death: -25, emiDeath: -25 };
function points_(d) {
  const n = k => Number(d[k]) || 0;
  return Math.floor(n('alive') / 3600) * PTS.hour + n('quests') * PTS.quest + n('emi') * PTS.emission
       + n('ach') * PTS.ach + n('notes') * PTS.note + n('deaths') * PTS.death + n('emiD') * PTS.emiDeath;
}

function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p.cfg) return out(cfgGet_(p.game || ''));
  if (p.cmd && p.id) return out({ ok: true, cmds: cmdList_(p.game || '', p.id), cv: cfgV_(p.game || ''), mv: cfgV_((p.game || '') + '#map') });
  if (p.top) { const r = top_(p.game || '', Math.min(50, Number(p.top) || 20), p.id || ''); r.cmds = p.id ? cmdList_(p.game || '', p.id) : []; return out(r); }
  return out({ ok: true, name: 'КПК Марс', keySet: !!key_() });
}

// GET …/exec?top=20&game=МАРС-5&id=K7F2 → { ok, list: [{ id, cs, fac, pts }], total, me: { place, pts } }
// me — місце гравця з цим ID серед усіх, навіть якщо він поза топом.
// Налаштування гри (розклад викидів, пороги датчика): публікує організатор, гравці лише читають.
// GET …/exec?cfg=1&game=МАРС-5 → { ok, cfg }
function cfgGet_(game) {
  const v = prop_('CFG_' + game);
  return { ok: true, cfg: v ? JSON.parse(v) : null };
}

function cfgV_(game) {
  const c = cfgGet_(game).cfg;
  return (c && c.v) || 0;
}

// ---------- пам'ять скрипта ----------
// Google обмежує читання властивостей (Gmail: 50 000 на добу), тому часті запити беруть їх із кешу.
// Запис оновлює і властивість, і кеш. Читання, поклавши значення в кеш, звіряє властивість ще раз:
// якщо саме в цю мить хтось записав новіше (переказ гравцю), у кеші лишиться новіше.
function prop_(k) {
  const c = CacheService.getScriptCache(), hit = c.get(k);
  if (hit !== null) return hit;
  const p = PropertiesService.getScriptProperties(), v = p.getProperty(k) || '';
  c.put(k, v, 1800);
  const now = p.getProperty(k) || '';
  if (now !== v) c.put(k, now, 1800);
  return now;
}
function propSet_(k, v) {
  const p = PropertiesService.getScriptProperties();
  if (v) p.setProperty(k, v); else p.deleteProperty(k);
  CacheService.getScriptCache().put(k, v, 1800);
}

function top_(game, n, id) {
  const sh = ss_().getSheetByName(SHEETS.player.name);
  if (!sh || sh.getLastRow() < 2) return { ok: true, list: [], total: 0, me: null, at: new Date() };
  const h = SHEETS.player.head, col = name => h.indexOf(name);
  const rows = sh.getRange(2, 1, sh.getLastRow() - 1, h.length).getValues();
  const all = rows.filter(r => !game || r[col('Гра')] === game)
    .map(r => ({ id: r[col('ID')], cs: r[col('Позивний')], fac: r[col('Фракція')], pts: Number(r[col('Очки')]) || 0 }))
    .sort((a, b) => b.pts - a.pts);
  const i = id ? all.findIndex(x => String(x.id) === String(id)) : -1;
  return { ok: true, list: all.slice(0, n), total: all.length, me: i < 0 ? null : { place: i + 1, pts: all[i].pts, cs: all[i].cs, fac: all[i].fac }, at: new Date() };
}

// ---------- команди організатора через інтернет ----------
// Організатор кладе в чергу підписану ним команду (лікувати / воскресити / досягнення) для гравця.
// КПК гравця забирає її разом із рейтингом і виконує; підробити команду без ключа організатора неможливо —
// скрипт лише передає текст, а підпис перевіряє КПК. Черга живе 72 години, скільки вміщує властивість (близько 50 переказів на гравця).
const CMD_TTL = 72 * 3600 * 1000; // довше за гру: хтось може дві доби бути без інтернету
function cmdKey_(game, pid) { return 'Q_' + game + '_' + pid; }
// fresh — читати саму властивість, а не кеш: перед записом, щоб не загубити переказ
function cmdLoad_(game, pid, fresh) {
  const v = fresh ? PropertiesService.getScriptProperties().getProperty(cmdKey_(game, pid)) : prop_(cmdKey_(game, pid));
  const now = Date.now();
  return (v ? JSON.parse(v) : []).filter(x => now - x.ts < CMD_TTL);
}
function cmdSave_(game, pid, list) {
  propSet_(cmdKey_(game, pid), list.length ? JSON.stringify(list) : '');
}
function cmdList_(game, pid) { return cmdLoad_(game, pid).map(x => x.raw); }

function doPost(e) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) return out({ ok: false, error: 'Таблиця зайнята, спробуйте ще раз' });
  try {
    const key = key_();
    if (!key) return out({ ok: false, error: 'GAME_KEY не задано у властивостях скрипта' });
    const body = JSON.parse(e.postData.contents || '{}');
    if (body.cmdq) { // { cmdq: { game, pid, raw }, sig }
      const q = body.cmdq;
      if (!q || !q.game || !q.pid || !/^MARS\|(CMD|PAY)\|/.test(String(q.raw || '')) || String(q.raw).length > 900) return out({ ok: false, error: 'Некоректна команда' });
      if (!valid_({ id: 'cmdq:' + q.game + ':' + q.pid, d: q.raw, sig: body.sig }, key)) return out({ ok: false, error: 'Підпис не збігається' });
      const list = cmdLoad_(q.game, q.pid, true);
      if (!list.some(x => x.raw === q.raw)) list.push({ raw: q.raw, ts: Date.now() });
      // властивість вміщує 9 КБ. Не влізло — відмовляємо, а не викидаємо старі перекази: КПК платника спробує ще
      if (Utilities.newBlob(JSON.stringify(list)).getBytes().length > 8800) return out({ ok: false, error: 'Черга гравця повна, хай він відкриє КПК з інтернетом' });
      cmdSave_(q.game, q.pid, list);
      return out({ ok: true, queued: list.length });
    }
    if (body.ack) { // { ack: { game, pid, raws: [..] }, sig } — гравець виконав команди
      const a = body.ack;
      if (!a || !a.game || !a.pid || !Array.isArray(a.raws)) return out({ ok: false, error: 'Некоректне підтвердження' });
      if (!valid_({ id: 'ack:' + a.game + ':' + a.pid, d: a.raws, sig: body.sig }, key)) return out({ ok: false, error: 'Підпис не збігається' });
      cmdSave_(a.game, a.pid, cmdLoad_(a.game, a.pid, true).filter(x => a.raws.indexOf(x.raw) < 0));
      return out({ ok: true });
    }
    if (body.cfg) {
      // підпис: HMAC(GAME_KEY, "cfg:<гра>|" + JSON налаштувань), як і для записів
      if (!valid_({ id: 'cfg:' + body.game, d: body.cfg, sig: body.sig }, key)) return out({ ok: false, error: 'Підпис не збігається' });
      propSet_('CFG_' + body.game, JSON.stringify(body.cfg));
      return out({ ok: true, cfg: true });
    }
    const ss = ss_();
    const res = { ok: true, added: 0, dup: 0, bad: 0, accepted: [] };
    const by = {};
    for (const r of body.records || []) {
      if (!r || !SHEETS[r.type] || !r.id || !valid_(r, key)) { res.bad++; continue; }
      (by[r.type] = by[r.type] || []).push(r);
    }
    for (const type of Object.keys(by)) {
      const sh = sheet_(ss, type);
      const n = type === 'player' ? by[type].filter(r => upsertPlayer_(sh, r)).length : appendAll_(sh, by[type]);
      res.added += n;
      res.dup += by[type].length - n;
      by[type].forEach(r => res.accepted.push(r.id)); // і нові, і повтори КПК може прибрати з черги
    }
    return out(res);
  } catch (err) {
    return out({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

// ---------- перевірка підпису ----------
// sig = перші 16 hex-символів HMAC-SHA256(GAME_KEY, id + "|" + JSON.stringify(d)).
// На грі підписуватиме датчик гравця, і ключ буде лише в датчиках і тут.
function valid_(r, key) {
  const msg = r.id + '|' + JSON.stringify(r.d);
  const raw = Utilities.computeHmacSha256Signature(msg, key, Utilities.Charset.UTF_8);
  const hex = raw.map(b => ('0' + (b & 255).toString(16)).slice(-2)).join('');
  return hex.slice(0, 16) === String(r.sig || '');
}

// ---------- запис ----------
// пачка записів одного виду: повтори відсіяти за rid і дописати решту одним зверненням
function appendAll_(sh, list) {
  const last = sh.getLastRow();
  const seen = new Set(last < 2 ? [] : sh.getRange(2, 1, last - 1, 1).getValues().map(x => String(x[0])));
  const rows = [];
  for (const r of list) if (!seen.has(r.id)) { seen.add(r.id); rows.push(row_(r)); }
  if (rows.length) {
    const need = last + rows.length - sh.getMaxRows();
    if (need > 0) sh.insertRowsAfter(sh.getMaxRows(), need + 200);
    sh.getRange(last + 1, 1, rows.length, rows[0].length).setValues(rows);
  }
  return rows.length;
}

function upsertPlayer_(sh, r) {
  const at = find_(sh, r.id);
  if (!at) { sh.appendRow(row_(r)); return true; }
  const old = sh.getRange(at, SHEETS.player.head.length).getValue();
  if (old instanceof Date && old.getTime() >= r.ts) return false; // у таблиці вже новіше
  sh.getRange(at, 1, 1, SHEETS.player.head.length).setValues([row_(r)]);
  return true;
}

// Текст, що починається з = + - @, Google-таблиця сприймає як формулу — гасимо апострофом.
function safe_(v) { return typeof v === 'string' && /^[=+\-@]/.test(v) ? "'" + v : v; }

function row_(r) { return rowRaw_(r).map(safe_); }

function rowRaw_(r) {
  const d = r.d || {}, ts = new Date(r.ts || Date.now());
  const base = [r.id, r.game || '', r.pid || '', d.cs || ''];
  switch (r.type) {
    case 'player': return base.concat([d.fac, d.spec, hm_(d.alive), d.deaths, d.reanim, d.earned, d.bal, d.ach, d.quests, d.notes, d.suit, d.emi || 0, points_(d), ts]);
    case 'ach':    return base.concat([d.name, d.perk, d.at, ts]);
    case 'event':  return base.concat([d.at, d.text, ts]);
    case 'money':  return base.concat([d.what, d.sum, d.at, ts]);
  }
}

// ---------- службове ----------
function sheet_(ss, type) {
  const cfg = SHEETS[type];
  let sh = ss.getSheetByName(cfg.name);
  if (sh && sh.getLastColumn() !== cfg.head.length) { // заголовки змінилися — оновлюємо перший рядок
    sh.getRange(1, 1, 1, Math.max(sh.getLastColumn(), cfg.head.length)).clearContent();
    sh.getRange(1, 1, 1, cfg.head.length).setValues([cfg.head]).setFontWeight('bold').setBackground('#2b2520').setFontColor('#ffb347');
  }
  if (!sh) {
    sh = ss.insertSheet(cfg.name);
    sh.getRange(1, 1, 1, cfg.head.length).setValues([cfg.head]).setFontWeight('bold').setBackground('#2b2520').setFontColor('#ffb347');
    sh.setFrozenRows(1);
    sh.hideColumns(1); // rid — службовий, для відсіювання повторів
  }
  return sh;
}

function find_(sh, rid) {
  const last = sh.getLastRow();
  if (last < 2) return 0;
  const hit = sh.getRange(2, 1, last - 1, 1).createTextFinder(rid).matchEntireCell(true).findNext();
  return hit ? hit.getRow() : 0;
}

function hm_(sec) {
  sec = Number(sec) || 0;
  return Math.floor(sec / 3600) + ':' + ('0' + Math.floor(sec % 3600 / 60)).slice(-2);
}

function key_() {
  return prop_('GAME_KEY'); // після зміни ключа скрипт побачить його щонайбільше за 30 хв
}

function out(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/** Ручна перевірка з редактора: створює аркуші, якщо їх ще немає. */
function setup() {
  const ss = ss_();
  Object.keys(SHEETS).forEach(t => sheet_(ss, t));
}

/** Перевірка з редактора: створює аркуші й додає одного тестового гравця.
 *  Запусти функцію test → у таблиці з'являться аркуші та рядок «Тест». Потім рядок можна видалити. */
function test() {
  const ss = ss_();
  Object.keys(SHEETS).forEach(t => sheet_(ss, t));
  const d = { cs: 'Тест', fac: 'Вільні', spec: '', alive: 7300, deaths: 1, reanim: 0, earned: 0, bal: 0, ach: 1, quests: 1, notes: 0, suit: '', emi: 1, emiD: 0 };
  upsertPlayer_(sheet_(ss, 'player'), { type: 'player', id: 'player:МАРС-5:TEST', game: 'МАРС-5', pid: 'TEST', ts: Date.now(), d: d });
  Logger.log('Таблиця: ' + ss.getUrl());
}

/** Очистити рейтинг: видаляє всі рядки аркуша «Гравці» (шапка лишається).
 *  Запусти з редактора: вибери функцію clearRating → ▶. */
function clearRating() { clearSheet_('player'); }

/** Очистити все: гравці, досягнення, події, гроші (шапки лишаються). */
function clearAll() { Object.keys(SHEETS).forEach(clearSheet_); }

function clearSheet_(type) {
  const sh = ss_().getSheetByName(SHEETS[type].name);
  if (!sh || sh.getLastRow() < 2) return;
  sh.deleteRows(2, sh.getLastRow() - 1);
}
