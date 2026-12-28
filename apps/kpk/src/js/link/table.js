// ---------- синхронізація з Google-таблицею ----------
async function hmac16(key, msg) {
  const enc = new TextEncoder();
  const k = await crypto.subtle.importKey("raw", enc.encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const b = new Uint8Array(await crypto.subtle.sign("HMAC", k, enc.encode(msg)));
  return [...b]
    .map(x => x.toString(16).padStart(2, "0"))
    .join("")
    .slice(0, 16);
}
function playerRec() {
  const d = sumData();
  return {
    type: "player",
    id: `player:${GAME}:${MY_ID}`,
    game: GAME,
    pid: MY_ID,
    ts: Date.now(),
    d: {
      cs: S.prof.cs || "",
      fac: S.faction,
      spec: S.prof.spec || "",
      alive: d.alive,
      deaths: d.deaths,
      reanim: d.reanim,
      earned: d.earned,
      emi: S.st.emiSurv || 0,
      emiD: S.st.emiDeaths || 0,
      bal: S.bal,
      ach: d.ach,
      quests: d.quests,
      notes: d.notes,
      suit: S.suit ? `${SUITS[S.suit.k].n} ${Math.floor(S.suit.dur)} %` : "",
    },
  };
}
