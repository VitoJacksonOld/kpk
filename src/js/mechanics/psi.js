// ---------- контролер: пси-удар ----------
// Маячок контролера «б'є» раз на 10 с і чутний 2 с. Датчик за ці 2 с ловить хвилю кілька разів, тому повтори від того самого маячка 6 с не рахуються.
const PSI_HIT = 30, // % здоров'я за одну хвилю без захисту
  PSI_REPEAT = 6000,
  PSI_SND = "media/controller.mp3";
const psiAt = {};
function psiWave(id) {
  const now = Date.now();
  if (now - (psiAt[id] || -1e9) < PSI_REPEAT) return;
  psiAt[id] = now;
  // шукаючи маячки, організатор не отримує шкоди; на базі й в укритті гравець захищений, як і від аномалій
  if (S.dead || !S.prof.reg || cur === "find" || S.place === "shelter" || isBase(S.place)) return;
  psiHit();
}
function psiHit() {
  const dm = PSI_HIT * (1 - Math.min(PROT_CAP, suitP().p) / 100);
  S.hp = Math.max(0, S.hp - dm);
  evt("hp", "Пси-удар контролера", -dm);
  log("Пси-удар контролера: −" + Math.round(dm) + " %");
  psiFx(dm);
  if (S.hp < 0.01) {
    S.hp = 0;
    die("Розум підкорив контролер");
  }
  draw();
  save();
}
