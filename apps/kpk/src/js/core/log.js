// ---- історія для блоків: здоров'я, радіація, костюм ----
const evt = (k, x, d = 0, ic = "") => {
  S.ev.unshift({ k, t: hhmm(), x, d: Math.round(d * 10) / 10, ic });
  if (S.ev.length > 200) S.ev.length = 200;
};
const evAcc = {};
const acc = (k, x, v) => {
  if (!v) return;
  const key = k + "|" + x;
  evAcc[key] = (evAcc[key] || 0) + v;
};
const flushAcc = () => {
  for (const key in evAcc) {
    const i = key.indexOf("|"),
      v = evAcc[key];
    if (Math.abs(v) >= 0.5) evt(key.slice(0, i), key.slice(i + 1), v);
    delete evAcc[key];
  }
};
const log = m => {
  ntAdd(m);
  tqEvent(m);
  S.log.unshift(`${hhmm()} ${m}`);
  S.log = S.log.slice(0, 8);
};
const hist = (amt, what) => {
  if (amt > 0) S.st.earned += amt;
  S.hist.unshift({ amt, what, t: hhmm() });
  tqAdd("money", { what, sum: amt });
  S.hist = S.hist.slice(0, 20);
};
