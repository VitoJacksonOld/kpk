// ---------- лідер фракції та заступник ----------
// Заступник (S.deputy) уміє все, що й лідер, окрім виключення з фракції та призначення заступників. Список S.squad спільний для лідера й заступників: sqSync.
// Коди: KICK ID~фракція~номер · DEP ID~фракція~номер~1|0 · ORD ID автора~фракція~позивний~номер~час~текст · FMP — як MRK, але від лідера бійцям.
// лідер МСОП водночас торговець: роль діє, доки він лідер
function isTr() {
  return !!S.trader || S.leader === "МСОП";
}
function cmdFac() {
  return S.leader || (S.deputy && S.deputy === S.faction ? S.deputy : "");
}
function noteN() {
  return Object.keys(S.notes).filter(k => !/^ORD/.test(k) && !S.notes[k].by).length;
}
const facN = () => Math.max(0, FACS.indexOf(cmdFac())),
  ldNo = () => {
    S.payN++;
    save();
    return MY_ID + S.payN;
  };
function squad() {
  const f = cmdFac();
  if (f && S.squadF !== f) {
    S.squadF = f;
    S.squad = [];
  }
  return (S.squad = S.squad || []);
}
// запис: id, cs, at, dep — заступник, out — виключено (код або 1), del — прибрано зі списку, u — час останньої зміни
const sqLive = () => squad().filter(m => !m.del),
  sqIn = () => sqLive().filter(m => !m.out);
function sqTouch(m) {
  m.u = Date.now();
  ldKey = "";
  save();
  clearTimeout(sqTm);
  sqTm = setTimeout(sqSync, 1200);
}
function sqAdd(id, cs, join) {
  const L = squad(),
    o = L.find(m => m.id === id),
    nm = String(cs || "").slice(0, 24);
  if (o) {
    const back = !!(o.del || (join && o.out));
    if (!back && (!nm || o.cs === nm)) return false;
    if (nm) o.cs = nm;
    if (back) {
      o.at = hhmm();
      o.dep = false;
      delete o.del;
      if (join) delete o.out;
    }
    sqTouch(o);
    return back;
  }
  const m = { id, cs: nm, at: hhmm() };
  L.unshift(m);
  sqTouch(m);
  return true;
}
// Спільний список через Google-таблицю. Перемагає новіша зміна кожного запису, тому телефони можуть міняти список незалежно, навіть без зв'язку.
let sqTm = 0,
  sqBusy = false,
  sqAt = 0,
  sqMsg = "";
const sqPack = L => L.map(m => [m.id, m.cs || "", m.at || "", (m.dep ? 1 : 0) + (m.out ? 2 : 0) + (m.del ? 4 : 0), m.u || 1]);
function sqMerge(rows) {
  const L = squad();
  let ch = false;
  for (const r of rows) {
    if (!Array.isArray(r) || !/^[A-Z0-9]{3,8}$/.test(r[0])) continue;
    const [id, cs, at, f, u] = r;
    let o = L.find(m => m.id === id);
    if (o && (o.u || 1) >= +u) continue;
    if (!o) L.push((o = { id }));
    ch = true;
    o.cs = String(cs).slice(0, 24);
    o.at = String(at).slice(0, 5);
    o.u = +u;
    o.dep = !!(f & 1);
    if (f & 2) o.out = o.out || 1;
    else delete o.out;
    if (f & 4) o.del = 1;
    else delete o.del;
  }
  return ch;
}
async function sqSync() {
  const fac = cmdFac(),
    say = t => {
      sqMsg = t;
      if ($("ldSy")) $("ldSy").textContent = t;
    };
  if (!fac || S.sim || sqBusy) return;
  if (!navigator.onLine) return say("Немає інтернету. Список оновиться, щойно з'явиться зв'язок.");
  const key = GAME_KEY,
    url = TABLE_URL;
  sqBusy = true;
  $("ldSyB").disabled = true;
  say("Синхронізую…");
  const game = `${GAME}#sq${FACS.indexOf(fac)}`;
  try {
    const r = await (await fetch(`${url}?cfg=1&game=${encodeURIComponent(game)}&t=${Date.now()}`)).json();
    if (!r.ok) throw 0;
    if (cmdFac() !== fac) return;
    const rem = r.cfg && Array.isArray(r.cfg.l) ? r.cfg.l : [];
    const ch = sqMerge(rem);
    if (ch) {
      ldKey = "";
      save();
    }
    const by = q => JSON.stringify([...q].sort((a, b) => (a[0] < b[0] ? -1 : 1)));
    let out = sqPack(squad());
    if (JSON.stringify(out).length > 8300) {
      const old = squad()
        .filter(m => m.del || m.out)
        .sort((a, b) => (a.u || 0) - (b.u || 0));
      while (old.length && JSON.stringify(out).length > 8300) {
        const x = old.shift();
        S.squad = squad().filter(m => m !== x);
        out = sqPack(squad());
      }
    }
    if (by(out) !== by(rem)) {
      const cfg = { l: out },
        sg = await hmac16(key, "cfg:" + game + "|" + JSON.stringify(cfg)),
        w = await (await fetch(url, { method: "POST", body: JSON.stringify({ cfg, game, sig: sg }) })).json();
      if (!w.ok) throw 0;
    }
    sqAt = Date.now();
    say("Синхронізовано о " + hhmm());
    if (cur === "lead") drawLead();
  } catch {
    say("Не вдалося синхронізувати. КПК спробує ще раз сам.");
  } finally {
    sqBusy = false;
    $("ldSyB").disabled = false;
  }
}
$("ldSyB").onclick = () => {
  if (S.sim) return ($("ldSy").textContent = "У симуляторі список не синхронізується");
  sqSync();
};
setInterval(sqSync, 60000);
setTimeout(sqSync, 4500);
addEventListener("online", () => setTimeout(sqSync, 800));
// через інтернет — та сама черга, що й для команд організатора; гравець отримає, коли його КПК матиме зв'язок
const ldWrap = raw => {
  const p = raw.split("|"),
    q = `L~${p[1]}~${p[2]}`;
  return `MARS|CMD|${q}|${sig("LDR" + q)}`;
};
function ldOpen(raw) {
  const p = String(raw).split("|");
  if (p.length !== 4 || !p[2].startsWith("L~") || sig("LDR" + p[2]) !== p[3]) return null;
  const [, k, ...r] = p[2].split("~");
  return ["KICK", "DEP", "ORD"].includes(k) ? mk(k, r.join("~")) : null;
}
async function ldSend(raw, ids, o) {
  const say = t => {
      o.n = t;
      if (qrO === o) qrDraw();
    },
    qrT = o.n;
  if (!ids.length || S.sim) return;
  if (!navigator.onLine) return say(qrT + " Інтернету зараз немає, тож покажи QR.");
  let ok = 0;
  say(qrT + " Надсилаю через інтернет…");
  for (const id of ids) {
    if (/^Надіслано/.test(await cmdSend(id, ldWrap(raw)))) ok++;
    say(`${qrT} Через інтернет надіслано: ${ok} з ${ids.length}.`);
  }
}
function kickTake(id, key) {
  const [pid, f] = id.split("~"),
    fac = FACS[+f];
  if (pid !== MY_ID) return { e: "Цей код виданий іншому гравцю" };
  if (S.used.includes(key)) return { e: "Цей код уже використано" };
  if (S.leader) return { e: "Лідера може зняти лише організатор" };
  if (!fac || S.faction !== fac) return { ok: `Ти вже не у фракції ${fac || ""}` };
  S.used.push(key);
  S.faction = "Вільні";
  S.deputy = "";
  log(`Тебе виключено з фракції ${fac}`);
  findTone();
  save();
  draw();
  return { ok: `Тебе виключено з фракції ${fac}.\nТепер ти Вільний` };
}
function depTake(id, key) {
  const [pid, f, , on] = id.split("~"),
    fac = FACS[+f];
  if (pid !== MY_ID) return { e: "Цей код виданий іншому гравцю" };
  if (S.used.includes(key)) return { e: "Цей код уже використано" };
  if (!fac || S.faction !== fac) return { e: `Спершу вступи у фракцію ${fac || ""}` };
  if (S.leader) return { e: "Ти вже лідер" };
  S.used.push(key);
  S.deputy = on === "1" ? fac : "";
  const m = on === "1" ? `Ти — заступник лідера фракції ${fac}\nТвій розділ — перший у «Модулях»` : "Ти більше не заступник лідера";
  log(m.split("\n")[0]);
  findTone();
  save();
  draw();
  if (on === "1") mark("more");
  return { ok: m };
}
function ordMark(k, o) {
  const L = (S.marks = S.marks || []);
  if (!(o.x >= 0 && o.x <= 1000 && o.y >= 0 && o.y <= 1500) || L.some(m => m.ord === k)) return;
  const m = { id: mId(), t: "point", ord: k, x: o.x, y: o.y, n: o.t.length > 22 ? o.t.slice(0, 21) + "…" : o.t, txt: o.t, at: o.at };
  if (o.by) {
    m.by = o.by;
    m.from = "ord";
  }
  L.push(m);
}
function ordTake(id, key) {
  const [pid, f, cs, n, atp, ...tx] = id.split("~"),
    [atr, ps] = atp.split("@"),
    [at, rw] = atr.split("$"),
    [px, py] = (ps || "").split(",").map(Number),
    fac = FACS[+f],
    text = tx.join("~").trim();
  if (!text) return { e: "Наказ пошкоджено" };
  if (!fac || S.faction !== fac) return { e: `Це наказ іншої фракції (${fac || "невідома"})` };
  const k = "ORD-" + n;
  if (!S.notes[k]) {
    S.orders = S.orders || {};
    S.orders[k] = { t: text.slice(0, 160), by: cs || pid, at };
    if (+rw > 0) S.orders[k].rw = Math.floor(+rw);
    if (ps && px >= 0 && px <= 1000 && py >= 0 && py <= 1500) {
      S.orders[k].x = px;
      S.orders[k].y = py;
      ordMark(k, S.orders[k]);
      if (cur !== "map") mark("map");
    }
    S.notes[k] = { at: hhmm(), read: false, n: Date.now() };
    ordNotes();
    log("Наказ від " + (cs || pid));
    mark("notes");
    findTone();
  }
  if (!ldNet) {
    nSel = k;
    nOpen = true;
    nKey = "";
    S.notes[k].read = true;
  }
  save();
  draw();
  if (!ldNet) {
    tab("notes");
    drawN();
  }
  return { ok: "Наказ: " + text + (+rw > 0 ? `\nВинагорода: ${Math.floor(+rw)} ₴` : "") };
}
let ldNet = false,
  ldKey = "",
  ldSel = null;
function ordNotes() {
  for (const k in S.orders || {})
    if (!NOTES[k]) {
      const o = S.orders[k],
        q = esc(o.t);
      NOTES[k] = {
        t: "msg",
        n: "Наказ: " + (q.length > 34 && o.t.length > 34 ? esc(o.t.slice(0, 32)) + "…" : q),
        s: `Від: ${esc(o.by)} · ${esc(o.at)}`,
        b: [["", q]].concat(
          o.rw ? [["Винагорода", `${o.rw} ₴. Виконай, покажи доказ лідеру, і він видасть гроші.`]] : [],
          o.x === undefined
            ? []
            : [
                [
                  "Місце",
                  (cellOf(o.x, o.y) ? "квадрат " + cellOf(o.x, o.y) : "поза сіткою") +
                    `<br><button class="btn am" type="button" data-omap="${k}" style="width:100%;min-height:52px;margin-top:12px">Показати на мапі</button>`,
                ],
              ],
        ),
      };
    }
}
function leaderScan(raw) {
  const p = String(raw || "")
      .trim()
      .split("|"),
    c = $("joinCard"),
    fac = cmdFac();
  c.hidden = false;
  const fail = m => {
    c.style.borderLeftColor = "var(--red)";
    c.innerHTML = `<span style="color:#ff8a76">${esc(m)}</span>`;
  };
  if (!fac) return fail("Ти не лідер фракції і не заступник");
  if (p[0] === "MARS" && p[1] === "MRK") {
    const r = useCode(raw);
    return r.e ? fail(r.e) : (c.hidden = true);
  }
  if (p[0] !== "MARS" || p[1] !== "ID" || p.length !== 4)
    return fail("Це не код гравця. Підходять його ID-QR («Профіль» → «Мій QR») і мітки з мапи");
  if (sig(p[1] + p[2]) !== p[3]) return fail("ПІДРОБКА: підпис не збігається");
  const [pid, ...nm] = p[2].split("."),
    full = nm.join("."),
    cs = idName(full),
    g = (full.match(/~(\d)$/) || [])[1],
    now = g === undefined ? "" : FACS[+g];
  if (pid === MY_ID) return fail("Це твій власний ID");
  const head = `<div style="font:500 18px var(--fh, Oswald),sans-serif;color:#fff">${esc(cs)} <span class="note">· ID ${esc(pid)}</span></div>`;
  if (now === fac) {
    const was = squad().find(m => m.id === pid && m.out && !m.del);
    if (was) {
      c.style.borderLeftColor = "var(--red)";
      c.innerHTML =
        head +
        `<div class="note">Цього гравця виключено, але його КПК ще не отримав команду.${S.leader ? " Покажи йому QR виключення: він у списку нижче." : " QR виключення може показати лідер."}</div>`;
      ldSel = pid;
      ldKey = "";
      return drawLead();
    }
    const add = sqAdd(pid, cs);
    ldSel = pid;
    save();
    c.style.borderLeftColor = "var(--ok)";
    c.innerHTML = head + `<div class="note">${add ? "Це твій боєць. Додано у список." : "Це твій боєць, він уже у списку."}</div>`;
    ldKey = "";
    return drawLead();
  }
  c.style.borderLeftColor = "var(--or)";
  const q = QUESTS[STORY[fac]];
  c.innerHTML =
    head +
    `<div class="note">${now ? "Зараз: " + esc(now) + ". " : ""}Прийняти у фракцію ${esc(fac)}?${q ? ` Разом із цим гравець отримає завдання «${esc(q.n)}».` : ""}</div><button class="btn am" id="joinBtn" style="width:100%;margin-top:10px">Прийняти</button>`;
  let code = "";
  $("joinBtn").onclick = () => {
    if (!code) {
      S.payN++;
      code = mk("JOIN", `${facN()}.${pid}.${S.payN}`);
      sqAdd(pid, cs, true);
      log(`Прийнято у фракцію: ${cs} (${pid})`);
      tone(1200, 0.1);
      save();
      drawLead();
      $("joinBtn").textContent = "Показати QR ще раз";
    }
    qrShow(
      {
        h: "Прийняття у фракцію",
        t: cs || pid,
        n: "Новачок сканує цей QR кнопкою «Сканувати» у своєму Профілі. Спрацює один раз і лише для нього. Сюжетне завдання фракції він отримає одразу.",
      },
      [{ raw: code }],
    );
  };
}
$("leadScan").onclick = () => scanLive(d => leaderScan(d));
function drawLead() {
  const fac = cmdFac();
  if (!fac) return;
  ksDraw();
  const L = sqLive(),
    key = JSON.stringify([fac, S.leader, L, ldSel, S.ordOut, (S.marks || []).length]);
  if (key === ldKey) return;
  ldKey = key;
  const inN = sqIn().length;
  $("ldT").textContent = S.leader ? "Лідер фракції" : "Заступник лідера";
  $("leadSub").textContent = `${fac} · у списку: ${inN}`;
  $("ldN").textContent = inN;
  $("ldList").innerHTML =
    L.map(m => {
      const on = m.id === ldSel;
      return `<div class="ldm ${m.out ? "out" : ""}"><button type="button" class="h" data-lm="${esc(m.id)}"><span><b>${esc(m.cs || m.id)}</b><small>ID ${esc(m.id)} · ${m.out ? "виключено о" : "у списку з"} ${esc(m.at)}</small></span>${m.id === MY_ID ? "<em>ти</em>" : m.out ? "<em>виключено</em>" : m.dep ? "<em>заступник</em>" : ""}</button>${!on || m.id === MY_ID ? "" : `<div class="a">${m.out ? `${S.leader ? `<button class="btn" type="button" data-la="kqr">Показати QR</button>` : ""}<button class="btn" type="button" data-la="del">Прибрати зі списку</button>` : `<button class="btn am" type="button" data-la="pay">Заплатити</button>${S.leader ? `<button class="btn" type="button" data-la="dep">${m.dep ? "Зняти заступника" : "Зробити заступником"}</button><button class="btn rd" type="button" data-la="kick">Виключити</button>` : ""}`}</div>`}</div>`;
    }).join("") || `<div class="note">Список порожній. Скануй ID-QR: новачків приймеш, а своїх просто додаси.</div>`;
  $("ldOrders").innerHTML = (S.ordOut || []).length
    ? `<div class="grp">Останні накази</div>` +
      S.ordOut
        .map(
          (o, i) =>
            `<div class="ldm"><button type="button" class="h" data-lo="${i}"><span><b style="font-size:15px">${esc(o.t)}</b><small>${esc(o.at)}${o.x === undefined ? "" : " · " + (cellOf(o.x, o.y) || "місце на мапі")} · торкнись, щоб показати QR</small></span></button>${o.rw && S.leader ? `<div class="a orw"><button class="btn${o.pd ? "" : " am"}" type="button" data-rw="${i}">${o.pd ? "Видати ще" : "Видати нагороду"} · ${o.rw} ₴</button>${o.pd ? `<small>Видано: ${esc(o.pd.join(", "))}</small>` : ""}</div>` : ""}</div>`,
        )
        .join("")
    : "";
}
$("ldList").onclick = e => {
  const h = e.target.closest("[data-lm]"),
    a = e.target.closest("[data-la]"),
    m = squad().find(x => x.id === ldSel);
  if (h) {
    ldSel = ldSel === h.dataset.lm ? null : h.dataset.lm;
    return drawLead();
  }
  if (!a || !m) return;
  const nm = m.cs || m.id,
    d = a.dataset.la;
  if (d === "pay") return payOpen({ to: m.id, name: m.cs, amt: 0, bill: 0, what: "" });
  if (d === "del") {
    m.del = 1;
    ldSel = null;
    sqTouch(m);
    return drawLead();
  }
  if (!S.leader) return; // призначати заступника й виключати може лише лідер
  if (d === "dep") {
    const on = !m.dep,
      raw = mk("DEP", `${m.id}~${facN()}~${ldNo()}~${on ? 1 : 0}`);
    m.dep = on;
    sqTouch(m);
    drawLead();
    const o = qrShow(
      {
        h: on ? "Призначення заступником" : "Зняття заступника",
        t: nm,
        n: "Гравець сканує цей QR кнопкою «Сканувати» у своєму Профілі. Код лише для нього.",
      },
      [{ raw }],
    );
    return ldSend(raw, [m.id], o);
  }
  if (d === "kick" && !sure(`Виключити ${nm} з фракції ${cmdFac()}?`)) return;
  const fresh = d === "kick" || m.out === 1;
  if (fresh) {
    m.out = mk("KICK", `${m.id}~${facN()}~${ldNo()}`);
    m.dep = false;
    if (d === "kick") m.at = hhmm();
    if (d === "kick") log(`Виключено з фракції: ${nm} (${m.id})`);
    sqTouch(m);
    drawLead();
  }
  if (!m.out) return;
  const o = qrShow(
    { h: "Виключення з фракції", t: nm, n: "Без інтернету гравець має відсканувати цей QR. Доти його КПК показує стару фракцію." },
    [{ raw: m.out }],
  );
  if (fresh) ldSend(m.out, [m.id], o);
};
$("ldMap").onclick = () => {
  const C = marksCodes("FMP", S.marks || []),
    n = $("ldNote");
  if (!C.length) {
    n.textContent = "На твоїй мапі ще немає міток. Постав їх у вкладці «Мапа» й повертайся.";
    return;
  }
  qrShow(
    {
      h: "Мапа для фракції",
      n: "Бійці відкривають «Профіль» → «Сканувати», і твої мітки з'являються на їхній мапі. Код підходить усім у фракції.",
    },
    C,
  );
};
const ordRaw = o =>
    mk(
      "ORD",
      `${MY_ID}~${facN()}~${mkCln(S.prof.cs).slice(0, 20)}~${o.n}~${o.at}${o.rw ? "$" + o.rw : ""}${o.x === undefined ? "" : `@${o.x},${o.y}`}~${o.t}`,
    ),
  ordO = o => ({
    h: "Наказ фракції",
    t: o.t + (o.x === undefined ? "" : ` · ${cellOf(o.x, o.y) || "місце на мапі"}`) + (o.rw ? ` · ${o.rw} ₴` : ""),
    n: "Боєць сканує QR кнопкою «Сканувати» в Профілі, і наказ з'являється в його Архіві.",
  });
let ordXY = null;
const ordPosDraw = () => {
  $("ordPosT").textContent = ordXY
    ? "Місце: " + (cellOf(...ordXY) ? "квадрат " + cellOf(...ordXY) : "поза сіткою")
    : "Вказати місце на мапі";
  $("ordPosX").hidden = !ordXY;
  $("ordPos").classList.toggle("am", !!ordXY);
};
$("ldOrd").onclick = () => {
  ordXY = null;
  ordPosDraw();
  $("ordTx").value = $("ordRw").value = "";
  $("ordRwB").hidden = !S.leader;
  $("ordRwT").textContent = `Винагорода ${ksFrom(S.leader)}, ₴ (необов'язково)`;
  $("ordErr").textContent = "";
  $("ordBox").hidden = false;
  $("ordTx").focus();
};
$("ordNo").onclick = () => {
  $("ordBox").hidden = true;
};
$("ordPos").onclick = () => {
  $("ordTx").blur();
  $("ordBox").hidden = true;
  mPick = true;
  mRul = null;
  mSel = null;
  mCur = ordXY;
  tab("map");
};
$("ordPosX").onclick = () => {
  ordXY = null;
  ordPosDraw();
};
{
  const back = () => {
    mPick = null;
    mCur = null;
    tab("lead");
    ordPosDraw();
    $("ordBox").hidden = false;
  };
  $("pickNo").onclick = back;
  $("pickOk").onclick = () => {
    if (!mCur) return;
    ordXY = mCur.map(Math.round);
    back();
  };
}
$("ordGo").onclick = () => {
  const t = $("ordTx").value.replace(/[|~]/g, " ").replace(/\s+/g, " ").trim().slice(0, 160);
  if (t.length < 3) return ($("ordErr").textContent = "Напиши текст наказу");
  if (!cmdFac()) return;
  const rw = S.leader ? Math.floor(+$("ordRw").value) || 0 : 0;
  if (rw < 0) return ($("ordErr").textContent = "Сума не може бути від'ємною");
  if (rw > 0 && rw > ksGet().bal) return ($("ordErr").textContent = `Не вистачає: ${ksGet().bal} ₴`);
  const o = { t, at: hhmm(), n: ldNo() };
  if (rw) o.rw = rw;
  if (ordXY) {
    [o.x, o.y] = ordXY;
    ordMark("ORD-" + o.n, o);
  }
  S.ordOut = [o, ...(S.ordOut || [])];
  S.ordOut = S.ordOut.filter((q, i) => i < 5 || (q.rw && !q.pd && i < 15)); // невиплачені нагороди не губляться
  log("Наказ фракції: " + t);
  save();
  drawLead();
  $("ordBox").hidden = true;
  const raw = ordRaw(o);
  ldSend(
    raw,
    sqIn()
      .map(m => m.id)
      .filter(q => q !== MY_ID),
    qrShow(ordO(o), [{ raw }]),
  );
};
$("ldOrders").onclick = e => {
  const rw = e.target.closest("[data-rw]");
  if (rw) return ksOpen("rw", S.ordOut[+rw.dataset.rw]);
  const b = e.target.closest("[data-lo]");
  if (b) {
    const o = S.ordOut[+b.dataset.lo];
    qrShow(ordO(o), [{ raw: ordRaw(o) }]);
  }
};
let leaveArm = 0;
$("leave").onclick = () => {
  const b = $("leave");
  $("pfErr").textContent = "";
  if (S.faction === "Вільні") return ($("pfErr").textContent = "Ти й так Вільний");
  if (S.leader) return ($("pfErr").textContent = "Лідер не може покинути фракцію — звернись до організатора");
  if (Date.now() - leaveArm < 3000) {
    leaveArm = 0;
    b.textContent = "Покинути фракцію";
    log(`Покинув фракцію ${S.faction}`);
    S.faction = "Вільні";
    S.deputy = "";
    save();
    draw();
    return;
  }
  leaveArm = Date.now();
  b.textContent = "Натисни ще раз — стати Вільним";
  setTimeout(() => {
    if (Date.now() - leaveArm >= 2900) b.textContent = "Покинути фракцію";
  }, 3000);
};
