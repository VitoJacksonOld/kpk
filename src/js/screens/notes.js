// ---------- нотатки ----------
$("nCat").onclick = e => {
  const b = e.target.closest("[data-n]");
  if (!b) return;
  nCat = b.dataset.n;
  drawN();
};
const nGo = id => {
  nSel = id;
  nOpen = true;
  S.notes[id].read = true;
  save();
  drawN();
  $("v-notes").scrollTop = 0;
};
$("nItems").onclick = e => {
  if (e.target.closest("[data-nscan]")) return scanLive(d => scanIn(d));
  const b = e.target.closest("[data-nid]");
  if (b) nGo(b.dataset.nid);
};
$("nDet").onclick = e => {
  const st = e.target.closest("[data-nid]");
  if (st) return nGo(st.dataset.nid);
  if (e.target.closest("#nGive")) return giveShow(nSel);
  const om = e.target.closest("[data-omap]"),
    oo = om && (S.orders || {})[om.dataset.omap];
  if (oo) return mapGo(oo.x, oo.y);
  if (e.target.closest(".back")) {
    nOpen = false;
    drawN();
    return;
  }
  const pb = e.target.closest("[data-play]");
  if (pb) {
    const n = S.notes[pb.dataset.play];
    $("aTm").textContent = "приклад";
    if (!n.heard) {
      n.heard = true;
      S.st.audio++;
      save();
      draw();
    }
  }
};
$("nDet").addEventListener(
  "play",
  e => {
    const id = e.target.dataset && e.target.dataset.aid,
      n = id && S.notes[id];
    if (n && !n.heard) {
      n.heard = true;
      S.st.audio++;
      save();
      draw();
    }
  },
  true,
);
// програвач записів: кругла кнопка й смужка звуку. Смужка — справжня гучність запису; дотик до неї перемотує.
const AUD_N = 90,
  audPk = {};
const audTm = t => Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
const audFake = id => {
  let x = 7;
  for (const c of String(id)) x = (x * 31 + c.charCodeAt(0)) >>> 0;
  return Array.from({ length: AUD_N }, (_, i) => {
    x = (x * 1103515245 + 12345) >>> 0;
    return 0.12 + ((0.75 * ((x >>> 16) & 255)) / 255) * (0.45 + 0.55 * Math.abs(Math.sin(i * 0.31)));
  });
};
const audWave = p =>
  p
    .map((v, i) => {
      const h = Math.max(2.5, v * 56);
      return `<rect x="${i * 4 + 0.8}" y="${(30 - h / 2).toFixed(1)}" width="2.4" height="${h.toFixed(1)}" rx="1.2"/>`;
    })
    .join("");
const audBar = at =>
  `<div class="aud"><button type="button" id="aPlay" class="apl" aria-label="Слухати" ${at}><svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="21.5"/><path class="ap" d="M19.5 15.8v16.4a1.6 1.6 0 0 0 2.4 1.4l13-8.2a1.6 1.6 0 0 0 0-2.8l-13-8.2a1.6 1.6 0 0 0-2.4 1.4z"/><path class="as" d="M17.5 15.5h4.6v17h-4.6zM26 15.5h4.6v17H26z"/></svg></button><svg class="awv" id="aWv" viewBox="0 0 360 60" preserveAspectRatio="none">${audWave(audPk[nSel] || audFake(nSel))}</svg><span class="atm" id="aTm"></span></div>`;
function audInit(a, u, id) {
  const b = $("aPlay"),
    w = $("aWv"),
    box = b.parentElement;
  let last = -1,
    raf = 0;
  const len = () => (isFinite(a.duration) && a.duration > 0 ? a.duration : 0),
    paint = () => {
      const d = len(),
        k = d ? Math.round((a.currentTime / d) * AUD_N) : 0;
      if (k !== last) {
        last = k;
        [...w.children].forEach((r, i) => r.classList.toggle("on", i < k));
      }
      $("aTm") && b.isConnected && ($("aTm").textContent = d ? audTm(a.paused && !a.currentTime ? d : a.currentTime) : "");
    };
  const loop = () => {
      paint();
      raf = !a.paused && b.isConnected ? requestAnimationFrame(loop) : 0;
    },
    st = () => {
      box.classList.toggle("play", !a.paused);
      b.setAttribute("aria-label", a.paused ? "Слухати" : "Пауза");
      if (!a.paused && !raf) loop();
      else paint();
    };
  b.onclick = () => {
    if (a.paused) a.play().catch(() => {});
    else a.pause();
  };
  ["play", "pause", "loadedmetadata", "seeked"].forEach(t => a.addEventListener(t, st));
  a.addEventListener("ended", () => {
    a.currentTime = 0;
    st();
  });
  const seek = e => {
    const r = w.getBoundingClientRect(),
      d = len();
    if (d) {
      a.currentTime = Math.max(0, Math.min(0.995, (e.clientX - r.left) / r.width)) * d;
      paint();
    }
  };
  let dn = false;
  w.onpointerdown = e => {
    dn = true;
    try {
      w.setPointerCapture(e.pointerId);
    } catch {}
    seek(e);
  };
  w.onpointermove = e => {
    if (dn) seek(e);
  };
  w.onpointerup = w.onpointercancel = () => {
    dn = false;
  };
  if (!audPk[id])
    fetch(u)
      .then(r => r.arrayBuffer())
      .then(q => new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 1, 22050).decodeAudioData(q))
      .then(q => {
        const c = q.getChannelData(0),
          n = c.length / AUD_N,
          p = [];
        for (let i = 0; i < AUD_N; i++) {
          let m = 0,
            k = 0;
          for (let j = Math.floor(i * n); j < (i + 1) * n; j += 3) {
            m += c[j] * c[j];
            k++;
          }
          p.push(Math.sqrt(m / (k || 1)));
        }
        const mx = Math.max(...p) || 1;
        audPk[id] = p.map(v => Math.pow(v / mx, 0.75));
        if (w.isConnected) {
          w.innerHTML = audWave(audPk[id]);
          last = -1;
          paint();
        }
      })
      .catch(() => {});
  st();
}
const N_T = [
    ["ord", "Накази"],
    ["msg", "Листи"],
    ["doc", "Документи"],
    ["audio", "Аудіо"],
  ],
  nKind = id => (/^ORD/.test(id) ? "ord" : NOTES[id].t);
const N_I = {
  ord: '<path d="M4 10v4h3l9 5V5l-9 5zM19 9.500v5"/>',
  msg: '<path d="M3 6h18v12H3zM3 7l9 7 9-7"/>',
  doc: '<path d="M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6"/>',
  audio:
    '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="8.500" cy="12" r="2"/><circle cx="15.500" cy="12" r="2"/><path d="M10.500 12h3"/>',
};
const nPl = (n, a, b, c) =>
  n + " " + (n % 10 === 1 && n % 100 !== 11 ? a : n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? b : c);
// непрочитані вгорі, далі від найновішого
const nAll = () =>
  Object.keys(S.notes)
    .filter(id => NOTES[id])
    .reverse();
const nList = () => {
  const l = nAll().filter(id => nCat === "all" || nKind(id) === nCat);
  return [...l.filter(id => !S.notes[id].read), ...l.filter(id => S.notes[id].read)];
};
let nOrd = [];
function drawN() {
  ordNotes();
  const all = nAll(),
    nw = all.filter(id => !S.notes[id].read).length,
    cats = N_T.filter(([k]) => all.some(id => nKind(id) === k));
  if (nCat !== "all" && !cats.some(c => c[0] === nCat)) nCat = "all";
  txt(
    "nSub",
    all.length ? nPl(all.length, "запис", "записи", "записів") + (nw ? ` · ${nPl(nw, "новий", "нові", "нових")}` : "") : "Поки порожньо",
  );
  const ch =
    cats.length < 2
      ? ""
      : [["all", "Усі"], ...cats]
          .map(
            ([k, t]) =>
              `<button type="button" class="${k === nCat ? "on" : ""}" aria-pressed="${k === nCat}" data-n="${k}">${t} <i>${k === "all" ? all.length : all.filter(id => nKind(id) === k).length}</i></button>`,
          )
          .join("");
  if ($("nCat").innerHTML !== ch) $("nCat").innerHTML = ch;
  const ids = nList();
  if (!nOpen) nOrd = ids;
  const h =
    ids
      .map(id => {
        const n = NOTES[id],
          q = S.notes[id],
          k = nKind(id);
        return `<button type="button" class="nrow ${q.read ? "" : "new"}" data-nid="${id}"><span class="nic"><svg viewBox="0 0 24 24">${N_I[k]}</svg></span><span class="t"><b>${k === "ord" ? n.n.replace(/^Наказ: /, "") : n.n}</b><small>${n.s}${q.by ? " · передав " + esc(q.by) : ""}</small></span><em>${q.read ? (k === "audio" && !q.heard ? "не прослухано" : q.at && k !== "ord" ? esc(q.at) : "") : "Нове"}</em></button>`;
      })
      .join("") ||
    `<div class="nemp"><svg viewBox="0 0 24 24">${N_I.doc}</svg><b>Записів ще немає</b><p>Шукай на полігоні QR на КПК загиблих, документах і касетах. Відскануй, і запис з'явиться тут.</p><button class="btn am" type="button" data-nscan>Сканувати</button></div>`;
  if ($("nItems").dataset.h !== h) {
    put("nItems", h);
    $("nItems").dataset.h = h;
  }
  const n = NOTES[nSel];
  const key = [nOpen, nSel].join("|");
  if (key === nKey && nOpen) return;
  nKey = key;
  $("nList").hidden = nOpen && !!n;
  $("nDet").hidden = !(nOpen && n);
  {
    const a = $("pAud");
    if (a) a.pause();
  }
  const nx = nOrd.indexOf(nSel),
    nb = (d, t) => {
      const id = nOrd[nx + d];
      return nOrd.length < 2
        ? ""
        : `<button class="btn" type="button" ${id && nx >= 0 ? `data-nid="${id}"` : "disabled"} aria-label="${t}">${d < 0 ? "‹" : "›"}</button>`;
    },
    who = n && n.t === "msg" && n.b.find(x => x[0]) && !/^ORD/.test(nSel) ? n.b.find(x => x[0])[0] : "";
  if (nOpen && n)
    put(
      "nDet",
      `<div class="hero ph"><h2>${n.n}</h2><div class="sub"><em>${n.s}</em></div></div><div class="pad note-body">${n.img ? `<img class="pcov" id="pCov" alt="" hidden>` : ""}
    ${n.file ? (n.t === "audio" ? `<audio preload="metadata" id="pAud" data-aid="${nSel}"></audio>` + audBar("") : `<img class="pimg" id="pImg" alt="">`) : n.t === "audio" ? `${audBar(`data-play="${nSel}"`)}<div class="lbl" style="margin-top:0">Розшифровка:</div>` : ""}
    ${n.b.map(([w, t], i) => (who && w ? `<div class="nbub ${w === who ? "" : "r"}">${i && n.b[i - 1][0] === w ? "" : `<b>${w}</b>`}${t}</div>` : `<p>${w ? `<b>${w}:</b> ` : ""}${t}</p>`)).join("")}${/^ORD/.test(nSel) || S.leader || S.faction === "Вільні" ? "" : `<button class="btn" type="button" id="nGive" style="width:100%;margin-top:14px">Передати лідеру</button>`}</div><div class="backbar nbk">${nb(-1, "Попередній запис")}<button class="btn back">До архіву</button>${nb(1, "Наступний запис")}</div>`,
    );
  if (nOpen && n && n.img)
    packFile(n.img).then(u => {
      const c = $("pCov");
      if (c && u) {
        c.src = u;
        c.hidden = false;
      }
    });
  if (nOpen && n && n.file)
    packFile(n.file).then(u => {
      const a = $("pAud"),
        im = $("pImg");
      if (a) {
        a.src = u || "";
        if (u) audInit(a, u, nSel);
      }
      if (im) im.src = u || "";
      if (!u)
        $("nDet")
          .querySelector(".note-body")
          .insertAdjacentHTML("afterbegin", `<p class="err">Файл не знайдено. Завантаж матеріали гри в Архіві.</p>`);
    });
}
