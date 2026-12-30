const mv = { x: 0, y: 0, w: 0, h: 0, el: 390, eh: 600 },
  layers = { base: 1, trade: 1, shelter: 1, quest: 1, zone: 1, marks: 1 };
let mCur = null,
  mapHold = 0,
  mr = 0,
  mLk = "",
  mapKey = "",
  mSel = null;
// завдання, яке гравець сам обрав кнопкою «Відстежувати»; лише воно пульсує на мапі
const trackedQuest = () => (taskAct().includes(S.trk) ? S.trk : "");
// Вигляд мапи: центр екрана (mv.x + w/2, mv.y + h/2), ширина mv.w і поворот mr навколо центра.
const rotV = (x, y, a) => {
  const r = (a * Math.PI) / 180,
    c = Math.cos(r),
    q = Math.sin(r);
  return [x * c - y * q, x * q + y * c];
};
const mCtr = () => [mv.x + mv.w / 2, mv.y + mv.h / 2];
const toView = (x, y) => {
  const [cx, cy] = mCtr(),
    [u, v] = rotV(x - cx, y - cy, mr);
  return [cx + u, cy + v];
};
const upr = o => `transform="rotate(${-mr} ${o.x} ${o.y})"`; // значки й написи лишаються рівними
function setVB() {
  const el = $("mapSvg"),
    W = el.clientWidth,
    H = el.clientHeight;
  if (W && H) {
    mv.el = W;
    mv.eh = H;
  }
  const a = mv.eh / mv.el,
    cs = Math.abs(Math.cos((mr * Math.PI) / 180)),
    sn = Math.abs(Math.sin((mr * Math.PI) / 180)),
    full = Math.max(1000 * cs + 1500 * sn, (1500 * cs + 1000 * sn) / a);
  if (!mv.w) {
    mv.w = 1000;
    mv.y = (1500 - 1000 * a) / 2;
  }
  mv.w = Math.max(180, Math.min(full, mv.w));
  mv.h = mv.w * a;
  const fit = (v, len, max, pad) => (len >= max ? (max - len) / 2 : Math.max(-pad, Math.min(max + pad - len, v))),
    pd = mv.w < 990 ? mv.w * 0.12 : 0;
  if (!mr) {
    mv.x = fit(mv.x, mv.w, 1000, pd);
    mv.y = fit(mv.y, mv.h, 1500, pd);
  } else {
    const all = mv.w > full - 1,
      lim = (c, m) => (all ? m / 2 : Math.max(0, Math.min(m, c)));
    const [cx, cy] = mCtr();
    mv.x = lim(cx, 1000) - mv.w / 2;
    mv.y = lim(cy, 1500) - mv.h / 2;
  }
  el.setAttribute("viewBox", `${mv.x} ${mv.y} ${mv.w} ${mv.h}`);
  const [cx, cy] = mCtr();
  $("mRot").setAttribute("transform", mr ? `rotate(${mr} ${cx} ${cy})` : "");
  $("mzN").hidden = !mr;
  $("mzN").firstElementChild.style.transform = `rotate(${mr}deg)`;
  mapEdge();
}
// літери й цифри квадратів завжди видно біля краю екрана
function mapEdge() {
  const k = mv.w / mv.el,
    st = MG.s / k < 15 ? 2 : 1,
    sz = Math.min(13, Math.max(9, (MG.s / k) * 0.5)),
    key = [k.toFixed(4), st].join();
  if (key !== mLk) {
    mLk = key;
    const t = (v, i) =>
      `<text data-i="${i}" font-size="${sz * k}" stroke-width="${3 * k}" fill="#d9cdb4" font-family="Oswald,sans-serif" text-anchor="middle">${v}</text>`;
    let r = "",
      c = "";
    for (let i = 0; i < MG.r; i += st) r += t(String(i + 1).padStart(2, "0"), i);
    for (let i = 0; i < MG.c; i += st) c += t(mCol(i), i);
    $("mLbl").innerHTML = `<g>${r}</g><g>${c}</g>`;
  }
  // кінець рядка чи стовпця, обрізаний краєм екрана
  const x0 = mv.x + 11 * k,
    x1 = mv.x + mv.w - 11 * k,
    y0 = mv.y + 8 * k,
    y1 = mv.y + mv.h - 9 * k,
    X1 = MG.x + MG.c * MG.s,
    Y1 = MG.y + MG.r * MG.s;
  const end = (a, b) => {
    const [ax, ay] = toView(...a),
      [bx, by] = toView(...b),
      dx = bx - ax,
      dy = by - ay;
    let t0 = 0,
      t1 = 1;
    for (const [p, q] of [
      [-dx, ax - x0],
      [dx, x1 - ax],
      [-dy, ay - y0],
      [dy, y1 - ay],
    ]) {
      if (Math.abs(p) < 1e-9) {
        if (q < 0) return null;
      } else {
        const r = q / p;
        if (p < 0) t0 = Math.max(t0, r);
        else t1 = Math.min(t1, r);
      }
    }
    return t0 > t1 ? null : [ax + dx * t0, ay + dy * t0];
  };
  const [r, c] = $("mLbl").children,
    seen = [],
    set = (t, p) => {
      t.style.display = p ? "" : "none";
      if (p) {
        t.setAttribute("x", p[0]);
        t.setAttribute("y", p[1] + sz * 0.36 * k);
      }
    };
  for (const t of c.children) {
    const x = MG.x + (+t.dataset.i + 0.5) * MG.s,
      p = end([x, Y1 + 9 * k], [x, MG.y]);
    if (p) seen.push(p);
    set(t, p);
  }
  for (const t of r.children) {
    const y = MG.y + (+t.dataset.i + 0.5) * MG.s,
      p = end([MG.x - 11 * k, y], [X1, y]);
    set(t, p && seen.every(q => Math.hypot(q[0] - p[0], q[1] - p[1]) > 15 * k) ? p : null);
  }
}
{
  let g = "";
  for (let i = 0; i <= MG.c; i++) g += `M${MG.x + i * MG.s} ${MG.y}V${MG.y + MG.r * MG.s}`;
  for (let i = 0; i <= MG.r; i++) g += `M${MG.x} ${MG.y + i * MG.s}H${MG.x + MG.c * MG.s}`;
  $("mBg").innerHTML =
    `<defs><pattern id="hA" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="14" height="14" fill="#ef8f2210"/><line x1="0" y1="0" x2="0" y2="14" stroke="#ef8f2240" stroke-width="4"/></pattern><pattern id="hR" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><rect width="14" height="14" fill="#d6c13a10"/><line x1="0" y1="0" x2="0" y2="14" stroke="#d6c13a40" stroke-width="4"/></pattern>
    <clipPath id="mClip"><path clip-rule="evenodd" d="M0 0H1000V1500H0ZM594 14H1000V138H594ZM184 1350H404V1438H184Z"/></clipPath></defs><image href="${MAP_IMG}" width="1000" height="1500" preserveAspectRatio="none"/><path clip-path="url(#mClip)" d="${g}" fill="none" stroke="#efe3c8" stroke-opacity=".3" stroke-width="1" vector-effect="non-scaling-stroke"/>`;
}
function drawCur() {
  const k = mv.w / mv.el;
  $("mCur").innerHTML = mCur
    ? `<g transform="translate(${mCur[0]} ${mCur[1]}) rotate(${-mr}) scale(${k})" fill="none" stroke-linecap="round">${[
        ["#0b0a09", 5, 0.75],
        ["#fff", 1.9, 0.95],
      ]
        .map(
          ([c, w, o]) =>
            `<path d="M0-23V-7M0 23V7M-23 0H-7M23 0H7M-13.5 0A13.5 13.5 0 0 1 13.5 0A13.5 13.5 0 0 1-13.5 0" stroke="${c}" stroke-width="${w}" stroke-opacity="${o}"/><circle r="${w > 3 ? 3.4 : 1.9}" fill="${c}"/>`,
        )
        .join("")}</g>`
    : "";
  const c = mCur && cellOf(...mCur);
  if (mRul) {
    const d = ruLen(),
      n = mRul.length;
    $("mapNote").textContent = n < 2 ? (n ? "Торкнись другої точки" : "Лінійка: торкнись першої точки") : `Відстань: ${ruTx(d)}`;
    $("mapNote").classList.toggle("big", n > 1);
    return;
  }
  $("mapNote").classList.remove("big");
  if (!mCur && Date.now() - mNoteT < 5000) return;
  $("mapNote").textContent = mCur
    ? c
      ? "Квадрат " + c
      : "Поза сіткою"
    : mPick
      ? "Вибери вид мітки й торкнись місця"
      : mEd
        ? "Редактор: будинки й мітки побачать усі гравці"
        : "Затисни місце, щоб поставити мітку";
}
const ruSeg = i => Math.hypot(mRul[i][0] - mRul[i - 1][0], mRul[i][1] - mRul[i - 1][1]) * M_PER,
  ruLen = () => mRul.reduce((q, _, i) => (i ? q + ruSeg(i) : 0), 0),
  ruTx = d => Math.round(d) + " м";
function drawMap(force) {
  setVB();
  const org = isOrg();
  if (!org) mEd = false;
  $("mzEd").hidden = !org || mEd;
  $("mkHouse").hidden = $("medBar").hidden = !mEd;
  $("mzRu").hidden = mEd || !!mPick;
  $("mzRu").classList.toggle("me", !!mRul);
  $("ruBar").hidden = !mRul;
  $("ruBk").disabled = $("ruCl").disabled = !mRul || !mRul.length;
  $("layers").hidden = mEd || !!mPick || !!mRul;
  $("mkBar").hidden = !mEd || !!mPick || !!mRul;
  $("pickBar").hidden = $("pickTy").hidden = !mPick;
  if (mPick || mRul) $("mzEd").hidden = true;
  $("mkSend").hidden = !!S.leader || !marksOwn().length;
  document.querySelector(".mapwrap").classList.toggle("ed", mEd);
  $("medPub").textContent = S.mapD && S.mapD.dirty ? "Опублікувати" : "Опубліковано ✓";
  const MC = mapCur();

  const pp = mePos(),
    [px, py] = pp || [0, 0],
    tq = trackedQuest(),
    key = [
      pp ? px : "-",
      pp ? py : "-",
      JSON.stringify(S.marks || []),
      gps.err,
      gps.ok,
      tq,
      tq && S.quests[tq] && S.quests[tq].step,
      S.faction,
      JSON.stringify(layers),
      mSel,
      mv.el,
      mv.eh,
      JSON.stringify(MC),
      JSON.stringify(mPick),
      mEd,
      mr,
    ].join("|");
  if (!force && (key === mapKey || document.activeElement === $("mkName") || (mapKey === "·" && mSel))) return;
  mapKey = key;
  const k = mv.w / mv.el,
    T = (x, y, t, c = "#cfc8bc", sz = 22) =>
      `<text x="${x}" y="${y}" fill="${c}" stroke-width="${3 * k}" font-size="${Math.min(sz, 15) * k}" font-family="Oswald,sans-serif" text-anchor="middle">${t}</text>`;
  let g = "",
    gn = "";
  const ring = (id, m) =>
    mSel === id
      ? `<circle cx="${m.x}" cy="${m.y}" r="${22 * k}" fill="none" stroke="#fff" stroke-width="${2 * k}" stroke-dasharray="${5 * k} ${3 * k}"/>`
      : "";
  MC.b.forEach(o => {
    const on = mEd && mSel === "B:" + o.id,
      w = o.w / 2,
      h = o.h / 2,
      L = o.w >= o.h,
      a = ((o.r + mr) * Math.PI) / 180;
    g += `<g class="bld" transform="translate(${o.x} ${o.y}) rotate(${o.r})"><rect x="${-w}" y="${-h}" width="${o.w}" height="${o.h}" fill="#4a4741" stroke="${on ? "#ffb347" : "#e6dcc6"}" stroke-width="${(on ? 2.4 : 1.4) * k}"/><path d="${L ? `M${-w} 0H${w}` : `M0 ${-h}V${h}`}" stroke="#1b1a18" stroke-width="${1.2 * k}"/>${on ? `<path d="M0 ${-h}V${-h - 22 * k}" stroke="#ffb347" stroke-width="${1.6 * k}"/><circle cy="${-h - 30 * k}" r="${10 * k}" fill="#16130f" stroke="#ffb347" stroke-width="${2 * k}"/><path d="M${-4.5 * k} ${-h - 28 * k}A${5 * k} ${5 * k} 0 1 1 ${4 * k} ${-h - 27 * k}" fill="none" stroke="#ffb347" stroke-width="${1.8 * k}"/><rect x="${w + 4 * k}" y="${h + 4 * k}" width="${17 * k}" height="${17 * k}" fill="#ffb347" stroke="#16130f" stroke-width="${1.5 * k}"/>` : ""}</g>`;
    if (o.n)
      gn +=
        `<g ${upr(o)}>` +
        T(o.x, o.y + (Math.abs(o.h * Math.cos(a)) + Math.abs(o.w * Math.sin(a))) / 2 + 14 * k, esc(o.n), "#ffe2ad", 13) +
        "</g>";
  });
  g += gn;
  if (layers.zone)
    for (const z of MAP.zones)
      if (z.x)
        g +=
          `<circle cx="${z.x}" cy="${z.y}" r="${z.r}" fill="url(#${z.t === "rad" ? "hR" : "hA"})" stroke="${z.t === "rad" ? "#d6c13a66" : "#ef8f2266"}" stroke-dasharray="8 6" stroke-width="2" data-m="z:${z.n}"/>` +
          T(z.x, z.y + z.r + 26 * k, z.n, z.t === "rad" ? "#d6c13a" : "#ef8f22", 18);
  if (layers.shelter)
    MAP.shelters.forEach((h, i) => {
      if (!h.x) return;
      g += `<g data-m="s:${i}" ${upr(h)}><rect x="${h.x - 14 * k}" y="${h.y - 14 * k}" width="${28 * k}" height="${28 * k}" fill="#0e0c0b" stroke="#7fb85a" stroke-width="${2.5 * k}"/>${T(h.x, h.y + 7 * k, "У", "#7fb85a", 18)}</g>`;
    });
  if (layers.base)
    MAP.bases.forEach((b, i) => {
      if (!b.x) return;
      const ok = canBase(b.f),
        c = ok ? "#7fb85a" : b.f === "МСОП" ? "#e0412f" : "#8b8378",
        s2 = 24 * k;
      g += `<g data-m="b:${i}" ${upr(b)}><rect x="${b.x - s2}" y="${b.y - s2}" width="${s2 * 2}" height="${s2 * 2}" transform="rotate(45 ${b.x} ${b.y})" fill="#16130f" stroke="${c}" stroke-width="${3 * k}"/>${T(b.x, b.y + 8 * k, b.f[0], c, 22)}${T(b.x, b.y + 54 * k, b.n.replace(" — база Вільних", ""), "#cfc8bc", 17)}</g>`;
    });
  if (layers.trade)
    MAP.traders.forEach((t, i) => {
      if (!t.x) return;
      g += `<g data-m="t:${i}" ${upr(t)}><circle cx="${t.x}" cy="${t.y}" r="${13 * k}" fill="#ef8f22" stroke="#16130f" stroke-width="${2 * k}"/>${T(t.x, t.y + 6 * k, "₴", "#16130f", 16)}</g>`;
    });
  if (layers.quest && tq) {
    const p = taskPt(tq);
    const q = k * Math.max(0.5, Math.min(1, 0.5 + (1000 / mv.w - 1) * 0.25));
    if (p)
      g += `<g data-m="q:${tq}" ${upr({ x: p[0], y: p[1] })}>${taskPulse(p[0], p[1], q)}${taskDot(tq, p, q)}${T(p[0], p[1] - 42 * q, "◆ " + p[2], "#ffb347", 18)}</g>`;
  }
  if (layers.marks || mEd)
    MC.k.forEach(m => {
      g += `<g ${upr(m)}>${ring("K:" + m.id, m)}<circle cx="${m.x}" cy="${m.y}" r="${17.5 * k}" fill="#16130f" stroke="#ffcf5c" stroke-width="${2 * k}"/>${mkIcon(m, k * 0.8)}${T(m.x, m.y + 33 * k, esc(m.n || (MK[m.t] || MK.point)[0]), "#ffe2ad", 14)}</g>`;
    });
  if (layers.marks && !mEd)
    (S.marks || []).forEach(m => {
      if (m.ord && (S.orders || {})[m.ord] && !ordMine(m.ord)) return; // завдання колишньої фракції
      if (layers.quest && m.ord && m.ord === tq && m.n) return; // головну мітку відстежуваного вже намальовано вище
      g += `<g ${upr(m)}>${ring("k:" + m.id, m)}${mkIcon(m, k)}${T(m.x, m.y + 30 * k, esc(m.n || (MK[m.t] || MK.point)[0]), "#fff", 14)}</g>`;
    });
  (mPick || []).forEach(([t, x, y]) => {
    g += `<g ${upr({ x, y })}>${mkIcon({ x, y, t: Object.keys(MK)[t] }, k * 1.15)}${T(x, y + 33 * k, mkN(t), "#fff", 14)}</g>`;
  });
  if (pp)
    g += `<g data-m="me" ${upr({ x: px, y: py })}><circle cx="${px}" cy="${py}" r="${40 * k}" fill="#4aa3ff18"/><circle cx="${px}" cy="${py}" r="${11 * k}" fill="#4aa3ff" stroke="#fff" stroke-width="${3 * k}"/>${T(px, py - 22 * k, "Ти", "#9ccfff", 16)}</g>`;
  if (mRul && mRul.length) {
    const L = "M" + mRul.map(p => p[0] + " " + p[1]).join("L");
    g +=
      `<g class="rul" pointer-events="none"><path d="${L}" fill="none" stroke="#0b0a09" stroke-opacity=".75" stroke-width="${6 * k}" stroke-linejoin="round" stroke-linecap="round"/><path d="${L}" fill="none" stroke="#fff" stroke-width="${2.6 * k}" stroke-dasharray="${9 * k} ${5 * k}"/>` +
      mRul
        .map(
          (p, i) =>
            `<circle cx="${p[0]}" cy="${p[1]}" r="${8 * k}" fill="${i === mRul.length - 1 ? "#ffb347" : "#fff"}" stroke="#0b0a09" stroke-width="${2.4 * k}"/>`,
        )
        .join("") +
      mRul
        .map((p, i) => {
          if (!i || ruSeg(i) / M_PER / k < 34) return "";
          const a = mRul[i - 1],
            m = { x: (p[0] + a[0]) / 2, y: (p[1] + a[1]) / 2 },
            t = ruTx(ruSeg(i)),
            w = (t.length * 7.4 + 12) * k;
          return `<g ${upr(m)}><rect x="${m.x - w / 2}" y="${m.y - 11 * k}" width="${w}" height="${22 * k}" rx="${11 * k}" fill="#0b0a09e6" stroke="#fff" stroke-width="${k}"/>${T(m.x, m.y + 5 * k, t, "#fff", 14)}</g>`;
        })
        .join("") +
      "</g>";
  }
  $("mDyn").innerHTML = g;
  document.querySelectorAll("#layers [data-l]").forEach(b => {
    const l = b.dataset.l;
    b.hidden = !(
      l === "marks" ||
      (l === "quest"
        ? Object.keys(MAP.qpts).length
        : MAP[{ base: "bases", trade: "traders", shelter: "shelters", zone: "zones" }[l]].some(o => o.x))
    );
  });
  drawCur();
  if (!mDrag) {
    drawSheet();
    const it = mItem(),
      sh = $("msheet");
    const vp = it && toView(it.o.x, it.o.y);
    sh.classList.toggle("atop", (!!it && (vp[1] - mv.y) / mv.h > 0.46) || (document.activeElement === $("mkName") && !!it));
    sh.classList.toggle("rt", !!it && (vp[0] - mv.x) / k < 330);
  }
}
const dist = (x, y) => {
  const q = mePos();
  return q ? Math.round((Math.hypot(x - q[0], y - q[1]) * M_PER) / 10) * 10 : null;
};
const distTx = (x, y) => {
  const d = dist(x, y);
  return d === null ? "" : " · ≈ " + d + " м";
};
function drawSheet() {
  const sh = $("msheet");
  if (String(mSel).startsWith("q:") && mSel !== "q:" + trackedQuest()) mSel = null; // завдання вже не відстежується
  if (!mSel) {
    sh.hidden = true;
    return;
  }
  if (mSel === "comp") return compSheet();
  const [t, id] = mSel.split(":");
  let n = "",
    d = "",
    x,
    y;
  if (t === "b") {
    const b = MAP.bases[+id];
    n = b.n;
    x = b.x;
    y = b.y;
    d = canBase(b.f) ? "Ти можеш тут відродитися" : "Тут ти не відродишся";
  }
  if (t === "t") {
    const r = MAP.traders[+id];
    n = r.n;
    x = r.x;
    y = r.y;
    d = "Торгівля, обмін, ремонт, здача завдань";
  }
  if (t === "s") {
    const h = MAP.shelters[+id];
    n = h.n;
    x = h.x;
    y = h.y;
    d = "Тут можна пересидіти викид";
  }
  if (t === "nofix") return;
  if (t === "z") {
    const z = MAP.zones.find(z => z.n === id);
    n = z.n;
    x = z.x;
    y = z.y;
    d = "Позначено приблизно — точні межі невідомі";
  }
  if (t === "q" && isOrd(id)) {
    const o = S.orders[id];
    n = "Завдання від лідера";
    x = o.x;
    y = o.y;
    d = esc(o.t);
  } else if (t === "q") {
    const q = QUESTS[id],
      st = S.quests[id],
      p = MAP.qpts[id][Math.min(st.step, MAP.qpts[id].length - 1)];
    n = q.n;
    x = p[0];
    y = p[1];
    d = "Зараз: " + q.steps[Math.min(st.step, q.steps.length - 1)];
  }
  if (t === "k" || t === "K" || t === "B") {
    const it = mItem();
    if (!it) {
      sh.hidden = true;
      mSel = null;
      return;
    }
    const m = it.o,
      cl = cellOf(m.x, m.y),
      at = (cl ? "Квадрат " + cl : "Поза сіткою") + distTx(m.x, m.y);
    if (t === "K" && !mEd) {
      sh.innerHTML = `<b>${esc(m.n || (MK[m.t] || MK.point)[0])}</b><span>${m.n ? (MK[m.t] || MK.point)[0] + " · " : ""}${at}</span>`;
      sh.hidden = false;
      return;
    }
    if (m.ord) {
      sh.innerHTML = `<b>Завдання${m.t === "point" ? "" : " · " + (MK[m.t] || MK.point)[0]}</b><span>${esc(m.txt || m.n)}<br>${at}${m.by ? " · від " + esc(m.by) : ""}${m.at ? ", " + esc(m.at) : ""}</span><div class="mkf"><button class="mkd" data-mdel="1">Видалити</button><button class="btn am" data-mok="1">Готово</button></div>`;
      sh.hidden = false;
      return;
    }
    const M = q => Math.round(q * M_PER);
    sh.innerHTML =
      `<b>${t === "B" ? "Будинок" : (MK[m.t] || MK.point)[0]}</b><span>${at}${m.by ? ` · від ${esc(m.by)}, ${esc(m.at || "")}` : ""}${t === "B" ? ` · ${M(m.w)} × ${M(m.h)} м` : ""}</span>` +
      (t === "B"
        ? ""
        : `<div class="mkr">${Object.keys(MK)
            .map(
              k2 =>
                `<button data-mt="${k2}" aria-label="${MK[k2][0]}" class="${m.t === k2 ? "on" : ""}"><svg viewBox="-16 -16 32 32">${mkIcon({ x: 0, y: 0, t: k2 }, 1)}</svg></button>`,
            )
            .join("")}</div>`) +
      `<input class="f" id="mkName" maxlength="24" placeholder="Назва (необов'язково)" value="${esc(m.n || "")}">` +
      (t === "B"
        ? `<div class="mkf"><button class="btn" data-mcp="1">Копія</button><button class="btn" data-mrt="1">Повернути 90°</button></div>`
        : "") +
      `<div class="mkf"><button class="mkd" data-mdel="1">Видалити</button><button class="btn am" data-mok="1">Готово</button></div>`;
    sh.hidden = false;
    return;
  }
  if (t === "me") {
    sh.innerHTML = `<b>Ти тут</b><span>На грі — за GPS телефона</span>`;
    sh.hidden = false;
    return;
  }
  sh.innerHTML = `<b>${n}</b><span>${d}${distTx(x, y)}</span>`;
  sh.hidden = false;
}
// Дотик — курсор стає туди. Тягнеш курсор — рухається він, тягнеш мапу — рухається мапа. Два пальці або + − — масштаб. Дотик до мітки — змінити чи видалити.
// Редактор організатора: вибраний будинок тягнеться пальцем, квадратик змінює розмір, кружечок повертає.
{
  const svg = $("mapSvg"),
    pts = new Map();
  let dg = null,
    pin = null,
    hold = 0,
    mTapT = 0;
  const at = (cx, cy) => {
    const r = svg.getBoundingClientRect(),
      k = mv.w / r.width;
    const [x0, y0] = mCtr(),
      [u, v] = rotV((cx - r.left - r.width / 2) * k, (cy - r.top - r.height / 2) * k, -mr);
    return [x0 + u, y0 + v, k];
  };
  const put = (x, y) => {
    mCur = [Math.max(0, Math.min(1000, x)), Math.max(0, Math.min(1500, y))];
    drawCur();
  };
  const near = (L, x, y, k) =>
    (L || [])
      .map(m => [Math.hypot(m.x - x, m.y + 5 * k - y) / k, m])
      .filter(q => q[0] < 28)
      .sort((a, b) => a[0] - b[0])
      .map(q => q[1])[0];
  const loc = (o, x, y) => {
    const a = (o.r * Math.PI) / 180,
      dx = x - o.x,
      dy = y - o.y;
    return [dx * Math.cos(a) + dy * Math.sin(a), dy * Math.cos(a) - dx * Math.sin(a)];
  };
  const inB = (o, x, y, p) => {
    const [u, v] = loc(o, x, y);
    return Math.abs(u) < o.w / 2 + p && Math.abs(v) < o.h / 2 + p;
  };
  const hit = (x, y, k) => {
    if (mPick || mRul) return null;
    const MC = mapCur();
    let m;
    if (mEd) {
      if ((m = near(MC.k, x, y, k))) return "K:" + m.id;
      m = MC.b.filter(o => inB(o, x, y, 0)).pop() || MC.b.filter(o => inB(o, x, y, 9 * k)).pop();
      return m ? "B:" + m.id : null;
    }
    if (!layers.marks) return null;
    if ((m = near(S.marks, x, y, k))) return "k:" + m.id;
    m = near(MC.k, x, y, k);
    return m ? "K:" + m.id : null;
  };
  // що саме хапає палець у вибраному об'єкті редактора
  const grab = (x, y, k) => {
    if (!mEd) return null;
    const it = mItem();
    if (!it) return null;
    const o = it.o;
    if (it.t === "K") return Math.hypot(o.x - x, o.y - y) < 28 * k ? { o, h: "mv" } : null;
    const [u, v] = loc(o, x, y);
    if (Math.hypot(u, v + o.h / 2 + 30 * k) < 20 * k) return { o, h: "rot" };
    if (Math.hypot(u - o.w / 2 - 13 * k, v - o.h / 2 - 13 * k) < 18 * k) return { o, h: "size" };
    return inB(o, x, y, 10 * k) ? { o, h: "mv" } : null;
  };
  const zoomTo = (w, cx, cy, sx, sy) => {
    mv.w = w;
    setVB();
    const k = mv.w / mv.el,
      [u, v] = rotV((sx - mv.el / 2) * k, (sy - mv.eh / 2) * k, -mr);
    mv.x = cx - u - mv.w / 2;
    mv.y = cy - v - mv.h / 2;
    drawMap(true);
  };
  mapGo = (x, y) => {
    mCur = null;
    const m = (S.marks || []).find(q => q.ord && Math.abs(q.x - x) < 1 && Math.abs(q.y - y) < 1);
    mSel = m ? "k:" + m.id : null;
    layers.marks = 1;
    document.querySelector('#layers [data-l="marks"]').classList.add("on");
    tab("map");
    zoomTo(Math.min(mv.w || 1000, 520), x, y, mv.el / 2, mv.eh / 2);
    if (!m) {
      mCur = [x, y];
      drawMap(true);
    }
  };
  const pinch = () => {
    const [a, b] = [...pts.values()],
      r = svg.getBoundingClientRect();
    return {
      d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1,
      a: (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI,
      mx: (a[0] + b[0]) / 2,
      my: (a[1] + b[1]) / 2,
      x: (a[0] + b[0]) / 2 - r.left,
      y: (a[1] + b[1]) / 2 - r.top,
    };
  };
  svg.addEventListener("contextmenu", e => e.preventDefault());
  svg.addEventListener("touchend", e => e.cancelable && e.preventDefault(), { passive: false });
  // щипок працює, навіть коли один палець потрапив на компас, кнопку чи віконце
  {
    const wrap = document.querySelector(".mapwrap"),
      ov = new Map();
    wrap.addEventListener(
      "pointerdown",
      e => {
        if (e.pointerType !== "touch") return;
        const own = svg.contains(e.target);
        if (!own) ov.set(e.pointerId, [e.clientX, e.clientY]);
        if (!ov.size || ov.size + pts.size + (own ? 1 : 0) !== 2) return;
        e.stopPropagation();
        clearTimeout(hold);
        mTapT = mapHold = Date.now();
        if (own) pts.set(e.pointerId, [e.clientX, e.clientY]);
        for (const [id, p] of ov) pts.set(id, p);
        ov.clear();
        for (const id of pts.keys())
          try {
            svg.setPointerCapture(id);
          } catch {}
        mSel = dg = null;
        drawMap(true);
        const p = pinch(),
          q = at(p.mx, p.my);
        pin = { d: p.d, w: mv.w, cx: q[0], cy: q[1], a: p.a, r: mr, on: false };
      },
      true,
    );
    ["pointerup", "pointercancel"].forEach(t => addEventListener(t, e => ov.delete(e.pointerId), true));
  }
  ["click", "mousedown", "pointerdown"].forEach(t =>
    $("msheet").addEventListener(
      t,
      e => {
        if (Date.now() - mTapT > 250) return;
        e.stopPropagation();
        e.preventDefault();
      },
      true,
    ),
  );
  svg.addEventListener("pointerdown", e => {
    if (document.activeElement && document.activeElement.id === "mkName") document.activeElement.blur();
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    try {
      svg.setPointerCapture(e.pointerId);
    } catch {}
    if (pts.size === 2) {
      const p = pinch(),
        q = at(p.mx, p.my);
      pin = { d: p.d, w: mv.w, cx: q[0], cy: q[1], a: p.a, r: mr, on: false };
      dg = null;
      return;
    }
    if (pts.size > 2) return;
    const [x, y, k] = at(e.clientX, e.clientY),
      rp = mRul ? mRul.findIndex(q => Math.hypot(x - q[0], y - q[1]) < 24 * k) : -1,
      onC = !mRul && mCur && Math.hypot(x - mCur[0], y - mCur[1]) < 30 * k,
      gr = onC ? null : grab(x, y, k);
    dg = {
      sx: e.clientX,
      sy: e.clientY,
      vx: mv.x,
      vy: mv.y,
      k,
      x,
      y,
      cur: onC ? [...mCur] : null,
      rp,
      r0: rp >= 0 && [...mRul[rp]],
      gr,
      o0: gr && { ...gr.o },
      mv: false,
      sheet: !!mSel,
    };
    clearTimeout(hold);
    if (!mEd && !mPick && !mRul && !hit(x, y, k) && x >= 0 && x <= 1000 && y >= 0 && y <= 1500) {
      const me = dg;
      hold = setTimeout(() => {
        if (dg !== me || me.mv || pin) return;
        dg = null;
        mapHold = Date.now();
        mCur = null;
        layers.marks = 1;
        document.querySelector('#layers [data-l="marks"]').classList.add("on");
        mTapT = Date.now();
        mSel = "k:" + markAdd(x, y, "point").id;
        drawMap(true);
        navigator.vibrate && navigator.vibrate(25);
        mMsg("Мітку поставлено. Вибери, що тут");
      }, 520);
    }
  });
  svg.addEventListener("pointermove", e => {
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pin) {
      if (pts.size === 2) {
        const p = pinch();
        let da = ((((p.a - pin.a) % 360) + 540) % 360) - 180;
        if (!pin.on && Math.abs(da) > 9) {
          pin.on = true;
          pin.a = p.a;
          da = 0;
        }
        if (pin.on) {
          mr = ((((pin.r + da) % 360) + 540) % 360) - 180;
          if (Math.abs(mr) < 5) mr = 0;
        }
        zoomTo((pin.w * pin.d) / p.d, pin.cx, pin.cy, p.x, p.y);
      }
      return;
    }
    if (!dg) return;
    const dx = e.clientX - dg.sx,
      dy = e.clientY - dg.sy;
    if (!dg.mv && Math.hypot(dx, dy) < 8) return;
    dg.mv = true;
    const [mx, my] = rotV(dx * dg.k, dy * dg.k, -mr);
    if (dg.rp >= 0 && mRul && mRul[dg.rp]) {
      mapHold = Date.now();
      mRul[dg.rp] = [Math.max(0, Math.min(1000, dg.r0[0] + mx)), Math.max(0, Math.min(1500, dg.r0[1] + my))];
      return drawMap(true);
    }
    if (dg.cur) {
      mapHold = Date.now();
      return put(dg.cur[0] + mx, dg.cur[1] + my);
    }
    if (dg.gr) {
      mapHold = Date.now();
      mDrag = true;
      const { o, h } = dg.gr,
        q = dg.o0,
        X = mx,
        Y = my,
        a = (q.r * Math.PI) / 180;
      if (h === "mv") {
        o.x = Math.max(0, Math.min(1000, q.x + X));
        o.y = Math.max(0, Math.min(1500, q.y + Y));
      } else if (h === "size") {
        const U = X * Math.cos(a) + Y * Math.sin(a),
          V = Y * Math.cos(a) - X * Math.sin(a);
        o.w = Math.max(5, Math.min(600, q.w + U));
        o.h = Math.max(5, Math.min(600, q.h + V));
        const du = (o.w - q.w) / 2,
          dv = (o.h - q.h) / 2;
        o.x = q.x + du * Math.cos(a) - dv * Math.sin(a);
        o.y = q.y + du * Math.sin(a) + dv * Math.cos(a);
      } else {
        const A = (px, py) => (Math.atan2(py - q.y, px - q.x) * 180) / Math.PI;
        let r = Math.round(q.r + A(dg.x + X, dg.y + Y) - A(dg.x, dg.y));
        r = ((r % 360) + 360) % 360;
        const n = Math.round(r / 90) * 90;
        o.r = Math.abs(r - n) < 4 ? n % 360 : r;
      }
      return drawMap(true);
    }
    mv.x = dg.vx - mx;
    mv.y = dg.vy - my;
    setVB();
  });
  const end = e => {
    clearTimeout(hold);
    mTapT = Date.now();
    pts.delete(e.pointerId);
    const d = dg;
    dg = null;
    if (mDrag) {
      mDrag = false;
      if (d && d.gr) mSave("B");
      drawMap(true);
    }
    if (pin) {
      mapHold = Date.now();
      if (!pts.size) pin = null;
      return;
    }
    if (!d) return;
    if ((d.cur || d.gr || d.rp >= 0) && d.mv) mapHold = Date.now();
    if (d.mv || e.type !== "pointerup") return;
    const [x, y, k] = at(e.clientX, e.clientY);
    if (mRul) {
      if (mRul.length >= 30) return;
      const o = layers.marks && (near(S.marks, x, y, k) || near(mapCur().k, x, y, k));
      mRul.push(o ? [o.x, o.y] : [Math.max(0, Math.min(1000, x)), Math.max(0, Math.min(1500, y))]);
      return drawMap(true);
    }
    if (mPick) return pickTap(x, y, k);
    const h = hit(x, y, k);
    if (h) {
      mCur = null;
      mSel = h === mSel ? null : h;
      return drawMap(true);
    }
    if (d.sheet) {
      mSel = null;
      drawMap(true);
    }
    const o = document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-m]");
    if (o) {
      mSel = o.dataset.m;
      return drawMap(true);
    }
    put(x, y);
  };
  svg.addEventListener("pointerup", end);
  svg.addEventListener("pointercancel", end);
  svg.addEventListener(
    "wheel",
    e => {
      e.preventDefault();
      const [x, y] = at(e.clientX, e.clientY),
        r = svg.getBoundingClientRect();
      zoomTo(mv.w * (e.deltaY > 0 ? 1.18 : 1 / 1.18), x, y, e.clientX - r.left, e.clientY - r.top);
    },
    { passive: false },
  );
  // кнопки + − наближають до курсора, а без нього — до центра екрана
  const zoom = f => {
    let p = mCur && toView(...mCur);
    if (!p || p[0] < mv.x || p[0] > mv.x + mv.w || p[1] < mv.y || p[1] > mv.y + mv.h) p = null;
    const [cx, cy] = p ? mCur : mCtr();
    zoomTo(mv.w * f, cx, cy, mv.el / 2, mv.eh / 2);
  };
  if (window.ResizeObserver)
    new ResizeObserver(() => {
      if (mapOn()) drawMap(true);
    }).observe(svg);
  const sheet = $("msheet");
  const setN = o => {
    const nm = $("mkName");
    if (nm) o.n = nm.value.trim().slice(0, 24);
  };
  sheet.addEventListener("click", e => {
    const it = mItem(),
      b = e.target.closest("[data-mt],[data-mdel],[data-mok],[data-mcp],[data-mrt]");
    if (!it || !b) return;
    const { o, L, t } = it,
      d = b.dataset;
    setN(o);
    if (d.mdel) {
      L.splice(L.indexOf(o), 1);
      mSel = null;
    } else if (d.mok) mSel = null;
    else if (d.mt) o.t = d.mt;
    else if (d.mrt) o.r = (o.r + 90) % 360;
    else if (d.mcp) {
      const c = { ...o, id: mId(), n: "", y: Math.min(1480, o.y + Math.max(o.h, 30) + 14) };
      L.push(c);
      mSel = "B:" + c.id;
    }
    mSave(t);
    drawMap(true);
  });
  sheet.addEventListener("change", e => {
    const it = e.target.id === "mkName" && mItem();
    if (it) {
      setN(it.o);
      mSave(it.t);
      mapKey = "·";
    }
  });
  // чотири мітки одразу; в редакторі ще й «Будинок»
  $("mkBar").innerHTML =
    Object.keys(MK)
      .map(
        (t, i) =>
          `<button type="button" ${i > 3 ? 'class="x2" ' : ""}data-mk="${t}"><svg viewBox="-16 -16 32 32">${mkIcon({ x: 0, y: 0, t }, 1)}</svg>${MK[t][0]}</button>`,
      )
      .join("") +
    `<button type="button" data-mk="house" id="mkHouse" hidden><svg viewBox="-16 -16 32 32"><rect x="-14" y="-7" width="28" height="14" fill="#4a4741" stroke="#e6dcc6" stroke-width="2"/><path d="M-14 0H14" stroke="#1b1a18" stroke-width="1.6"/></svg>Будинок</button><button type="button" id="mkMo" aria-expanded="false"><svg viewBox="-16 -16 32 32"><path d="M-7-3L0 4 7-3" fill="none" stroke="currentColor" stroke-width="2.600"/></svg><span>Ще</span></button>`;
  $("mkMo").onclick = () => {
    const on = $("mkBar").classList.toggle("all");
    $("mkMo").setAttribute("aria-expanded", on);
    $("mkMo").lastElementChild.textContent = on ? "Згорнути" : "Ще";
  };
  const place = (t, x, y) => {
    mSel = mCur = null;
    if (mEd) {
      const D = mDraft(),
        id = mId();
      if (t === "house") {
        const l = D.b[D.b.length - 1];
        D.b.push({ id, x, y, w: l ? l.w : 74, h: l ? l.h : 22, r: l ? l.r : 0, n: "" });
        mSel = "B:" + id;
      } else D.k.push({ id, t, x, y, n: "" });
      mSave("K");
      return drawMap(true);
    }
    layers.marks = 1;
    document.querySelector('#layers [data-l="marks"]').classList.add("on");
    markAdd(x, y, t);
    mMsg("Мітку поставлено. Торкнись її, щоб змінити");
  };
  // значок можна натиснути (стане на місце курсора) або витягнути пальцем просто на мапу; під час тягнення він вище пальця, щоб його було видно
  let mdEnd = 0;
  const bar = $("mkBar"),
    gh = $("mGhost"),
    LIFT = 44;
  const over = (x, y) => {
    const r = svg.getBoundingClientRect();
    if (x < r.left || x > r.right || y < r.top || y > r.bottom) return null;
    const [a, b] = at(x, y);
    return a >= 0 && a <= 1000 && b >= 0 && b <= 1500 ? [a, b] : null;
  };
  bar.addEventListener("pointerdown", e => {
    const b = e.target.closest("[data-mk]");
    if (!b || md) return;
    md = { id: e.pointerId, t: b.dataset.mk, b, x: e.clientX, y: e.clientY, on: false };
    try {
      bar.setPointerCapture(e.pointerId);
    } catch {}
  });
  bar.addEventListener("pointermove", e => {
    if (!md || e.pointerId !== md.id) return;
    if (!md.on) {
      if (Math.hypot(e.clientX - md.x, e.clientY - md.y) < 10) return;
      md.on = true;
      mSel = mCur = null;
      drawMap(true);
      gh.innerHTML = md.b.querySelector("svg").outerHTML;
      gh.hidden = false;
    }
    const y = e.clientY - LIFT,
      p = over(e.clientX, y);
    gh.style.transform = `translate(${e.clientX}px,${y}px)`;
    gh.classList.toggle("no", !p);
    mMsg(p ? "Квадрат " + (cellOf(...p) || "—") : "Відпусти над мапою");
  });
  const mdUp = e => {
    if (!md || e.pointerId !== md.id) return;
    const d = md;
    md = null;
    gh.hidden = true;
    if (!d.on) {
      if (e.type === "pointerup") {
        mdEnd = Date.now();
        tapMk(d.t);
      }
      return;
    }
    mdEnd = Date.now();
    const p = e.type === "pointerup" && over(e.clientX, e.clientY - LIFT);
    if (p) place(d.t, ...p);
    else drawMap(true);
  };
  bar.addEventListener("pointerup", mdUp);
  bar.addEventListener("pointercancel", mdUp);
  const tapMk = t => {
    if (!mCur) {
      mSel = null;
      drawMap(true);
      return mMsg("Перетягни значок на мапу або спершу торкнись місця");
    }
    place(t, ...mCur);
  };
  bar.onclick = e => {
    const b = e.target.closest("[data-mk]");
    if (b && Date.now() - mdEnd > 500) tapMk(b.dataset.mk);
  }; // клавіатура й програмний клік
  // лінійка: починається від вибраної мітки або курсора, далі кожен дотик додає точку, а точку можна тягнути
  $("mzRu").onclick = () => {
    if (mRul) mRul = null;
    else {
      const it = mItem();
      mRul = it ? [[it.o.x, it.o.y]] : mCur ? [[...mCur]] : [];
    }
    mSel = mCur = null;
    mNoteT = 0;
    drawMap(true);
  };
  $("ruBk").onclick = () => {
    mRul && mRul.pop();
    drawMap(true);
  };
  $("ruCl").onclick = () => {
    if (mRul) mRul = [];
    drawMap(true);
  };
  $("ruOk").onclick = () => {
    mRul = null;
    drawMap(true);
  };
  $("mzEd").onclick = () => {
    if (!isOrg()) return;
    mDraft();
    mEd = true;
    mSel = mCur = null;
    drawMap(true);
  };
  $("medOk").onclick = () => {
    mEd = false;
    mSel = mCur = null;
    drawMap(true);
    if (S.mapD && S.mapD.dirty) mMsg("Чернетку збережено. Гравці побачать зміни після публікації");
  };
  $("medPub").onclick = () => {
    mSel = null;
    drawMap(true);
    mapPub();
  };
  $("medQr").onclick = async () => {
    const raw = await mapRaw(Date.now());
    if (!window.qrcode || raw.length > 1500) return mMsg("Мапа завелика для QR. Опублікуй її через інтернет");
    const q = qrcode(0, "L");
    q.addData(raw);
    q.make();
    $("mqQr").innerHTML = q.createImgTag(4, 0);
    $("mqBox").hidden = false;
  };
  $("mqOk").onclick = () => {
    $("mqBox").hidden = true;
  };
  $("mzN").onclick = () => {
    const [x, y] = mCtr();
    mr = 0;
    zoomTo(mv.w, x, y, mv.el / 2, mv.eh / 2);
  };
  $("mzIn").onclick = () => zoom(0.7);
  $("mzOut").onclick = () => zoom(1 / 0.7);
  $("mzMe").onclick = () => {
    const q = mePos();
    if (!q) {
      mSel = "nofix";
      $("msheet").innerHTML =
        "<b>Положення невідоме</b><span>" +
        (MAP.geo ? "GPS недоступний або заглушений" : "Мапу ще не прив'язано до GPS") +
        ". Мапа й мітки працюють без нього.</span>";
      $("msheet").hidden = false;
      return;
    }
    const [px, py] = q;
    mSel = "me";
    zoomTo(Math.min(mv.w, 500), px, py, mv.el / 2, mv.eh / 2);
  };
  $("layers").onclick = e => {
    const b = e.target.closest("[data-l]");
    if (!b) return;
    layers[b.dataset.l] ^= 1;
    b.classList.toggle("on", !!layers[b.dataset.l]);
    drawMap(true);
  };
}
