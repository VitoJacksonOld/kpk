// ---------- короткий код оплати: замість QR його можна продиктувати й набрати вручну ----------
// просто ID         K7F2A                    — кому платити
// рахунок           K7F2A-300-12-Q4T         — кому-сума-номер-перевірка
// підтвердження     K7F2A-300-7-12-Q4TX      — від кого-сума-номер-рахунок-перевірка; підходить лише отримувачу
// Перевірка ловить помилку набору. O й 0, I й 1 у ній не розрізняються.
const scChk = (s, n) => sig(s).slice(0, n).replace(/O/g, "0").replace(/I/g, "1"),
  scName = id => [...(S.ppl || []), ...(S.squad || [])].find(x => x.id === id)?.cs || "";
// повний код із QR → короткий
function shortMake(raw) {
  const p = String(raw).split("|"),
    a = (p[2] || "").split(".");
  if (p[1] === "ID") return a[0];
  if (p[1] === "BILL") return [a[0], a[1], a[2], scChk("B" + a.slice(0, 3).join("."), 3)].join("-");
  if (p[1] === "PAY") return [a[0], a[2], a[1], a[4] || 0, scChk("P" + [a[0], a[1], a[2], a[3], a[4] || 0].join("."), 4)].join("-");
  return "";
}
// набране вручну → повний код; не короткий код повертається як є, з помилкою — { e }
function shortOpen(v) {
  v = String(v).trim();
  if (/^MARS\|/i.test(v)) return v;
  const a = v
      .toUpperCase()
      .split(/[\s\-–—._]+/)
      .filter(Boolean),
    bad = { e: "У коді помилка. Перевір букви й цифри." };
  if (!/^[A-Z2-9]{4,5}$/.test(a[0] || "")) return v;
  const id = a[0],
    nm = pTx(scName(id), 20);
  if (a.length === 1) return mk("ID", `${id}.${nm}`);
  if (!a.slice(1, -1).every(x => /^\d{1,9}$/.test(x))) return bad;
  const k = a[a.length - 1].replace(/O/g, "0").replace(/I/g, "1"),
    n = a.slice(1, -1).map(Number);
  if (a.length === 4) {
    const b = `${id}.${n[0]}.${n[1]}`;
    return scChk("B" + b, 3) === k ? mk("BILL", `${b}.${nm}.`) : bad;
  }
  if (a.length === 5) {
    const b = `${id}.${n[1]}.${n[0]}.${MY_ID}.${n[2]}`;
    return scChk("P" + b, 4) === k
      ? mk("PAY", `${b}.${nm}`)
      : { e: "Код не підходить: у ньому помилка або переказ призначено іншому гравцю." };
  }
  return bad;
}
