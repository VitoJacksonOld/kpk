// ---------- керування грою: цифрові підписи організатора (ECDSA P-256) ----------
const ORG_PUB = {
  kty: "EC",
  crv: "P-256",
  x: "hON_2zYLT-mZ9qdQZ3wjHyVJY07Wm2vMDCdMNFhFWss",
  y: "ZvTNmhJB4suKCw8_EGw4gTciqbaSoNK5fGwpNHdcxbE",
};
const B64 = {
  e: u =>
    btoa(String.fromCharCode(...u))
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, ""),
  d: s => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0)),
};
const ORGK = "kpk-org-key",
  ECP = { name: "ECDSA", namedCurve: "P-256" },
  ECS = { name: "ECDSA", hash: "SHA-256" };
const ORG_ENC = {
  s: "v5v5HTlnOCfLgUCbAtqCkA",
  v: "FJPlGwjSwURl39XU",
  i: 600000,
  c: "cja7d09aCqCDBhfY5P3YEW7qs_nLAMekFrS5Vr71ADYOjliVx3Pc9k3oc3Xz1N33LIXw23rB1RPc_iWlbyRQs2CpMvp_7ihnen0l3ksZIe_PQ0IYS5nDhBb7SaBf_QoSXwYtfa212N1Yt_RdSnqwijatm0C5Jo1lJnA_8VU_gy6T0ibn0gRVZTJRZMZBLen8Y8lf3zCnuIP4er9naQW7IxvoBMeQuledqJQiEL-SFsJVHa0-jCLE1PztcpCuUJX-",
};
const orgKeyJwk = () => {
  try {
    return JSON.parse(localStorage.getItem(ORGK));
  } catch {
    return null;
  }
};
const isOrg = () => !!orgKeyJwk();
async function cmdMake(obj) {
  const k = await crypto.subtle.importKey("jwk", orgKeyJwk(), ECP, false, ["sign"]),
    p = B64.e(new TextEncoder().encode(JSON.stringify(obj)));
  return `MARS|CMD|${p}|${B64.e(new Uint8Array(await crypto.subtle.sign(ECS, k, new TextEncoder().encode(p))))}`;
}
async function cmdOpen(raw) {
  const p = raw.split("|");
  if (p.length !== 4 || p[1] !== "CMD") return null;
  try {
    const k = await crypto.subtle.importKey("jwk", ORG_PUB, ECP, false, ["verify"]);
    return (await crypto.subtle.verify(ECS, k, B64.d(p[3]), new TextEncoder().encode(p[2])))
      ? JSON.parse(new TextDecoder().decode(B64.d(p[2])))
      : false;
  } catch {
    return null;
  }
}
async function orgLogin(pw) {
  try {
    const km = await crypto.subtle.importKey("raw", new TextEncoder().encode(pw.trim()), "PBKDF2", false, ["deriveKey"]);
    const k = await crypto.subtle.deriveKey(
      { name: "PBKDF2", salt: B64.d(ORG_ENC.s), iterations: ORG_ENC.i, hash: "SHA-256" },
      km,
      { name: "AES-GCM", length: 256 },
      false,
      ["decrypt"],
    );
    const txt = new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: B64.d(ORG_ENC.v) }, k, B64.d(ORG_ENC.c)));
    return await orgKeyImport(txt);
  } catch {
    return "Неправильний пароль";
  }
}
async function orgKeyImport(txt) {
  let j;
  try {
    j = JSON.parse(txt.trim());
  } catch {
    return "Це не ключ: має бути текст у фігурних дужках";
  }
  try {
    const sk = await crypto.subtle.importKey("jwk", j, ECP, false, ["sign"]),
      vk = await crypto.subtle.importKey("jwk", ORG_PUB, ECP, false, ["verify"]),
      d = new TextEncoder().encode("test");
    if (!(await crypto.subtle.verify(ECS, vk, await crypto.subtle.sign(ECS, sk, d), d))) return "Ключ не підходить до цієї гри";
  } catch {
    return "Ключ пошкоджено або не підходить";
  }
  localStorage.setItem(ORGK, JSON.stringify({ kty: j.kty, crv: j.crv, x: j.x, y: j.y, d: j.d }));
  return "";
}
async function scanIn(raw) {
  raw = String(raw).trim();
  if (/^MARS\|CMD\|/.test(raw)) {
    const c = await cmdOpen(raw);
    showRes(
      c
        ? useCmd(c)
        : { e: c === false ? "ПІДРОБКА: підпис організатора не збігається" : "Не вдалося перевірити код (потрібен захищений адрес https)" },
    );
    return;
  }
  const q = raw.split("|");
  if (S.dead && !(q[0] === "MARS" && (q[1] === "MED75" || q[1] === "SCI")))
    return showRes({
      e: canReanim()
        ? "Тебе піднімуть лише синя або жовта аптечка чи команда організатора"
        : "Мертвий може сканувати лише команди організатора. Відродишся на своїй базі.",
    });
  if (q[0] === "MARS" && q.length === 4) {
    if (q[1] === "ID" || q[1] === "BILL") {
      const r = payRead(q);
      if (r.e || S.dead) {
        return showRes(r.e ? r : { e: "Мертві не платять" });
      }
      return payOpen(r);
    }
    if (PRN.includes(q[1]) || q[3].length > 60) {
      const v = await prnOpen(q);
      if (!v)
        return showRes({
          e:
            v === null ? "Код без підпису організатора. Діють лише надруковані картки гри." : "ПІДРОБКА: підпис організатора не збігається",
        });
      if (/(^|-)TEST/.test(q[2]))
        return showRes({ ic: q[1], ok: `Пробна картка: ${KINDS[q[1]]}\nКод читається, підпис справжній. На гру не впливає.` });
      return showRes(prnUse(q[1], q[2]));
    }
  }
  showRes(useCode(raw));
}
// друковані картки: MARS|вид|номер|підпис організатора (ECDSA). Перевіряється без інтернету, підробити без ключа не можна.
const PRN = ["MED50", "MED75", "SCI", "ANTI", "VODKA", "ANABIO", "SUIT", "LEAD"];
async function prnOpen(p) {
  if (p.length !== 4 || p[3].length < 60) return null;
  try {
    const k = await crypto.subtle.importKey("jwk", ORG_PUB, ECP, false, ["verify"]);
    return await crypto.subtle.verify(ECS, k, B64.d(p[3]), new TextEncoder().encode(p.slice(0, 3).join("|")));
  } catch {
    return false;
  }
}
// постійна картка торговця (номер T1-PERM): діє в усіх гравців скільки завгодно разів; пауза 10 с лише від випадкового подвійного сканування
const permAt = {};
function prnUse(kind, id) {
  if (!/-PERM$/.test(id)) return useCode(mk(kind, id));
  const k = kind + id,
    w = 10000 - (Date.now() - (permAt[k] || -1e9));
  if (w > 0) return { e: `Щойно використано. Ще раз можна за ${Math.ceil(w / 1000)} с` };
  const r = useCode(mk(kind, id + "-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)));
  if (!r.e) permAt[k] = Date.now();
  return r;
}
async function prnSign(kind, id) {
  const k = await crypto.subtle.importKey("jwk", orgKeyJwk(), ECP, false, ["sign"]),
    b = `MARS|${kind}|${id}`;
  return b + "|" + B64.e(new Uint8Array(await crypto.subtle.sign(ECS, k, new TextEncoder().encode(b))));
}
