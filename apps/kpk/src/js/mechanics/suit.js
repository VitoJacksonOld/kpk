const REVIVE_SEC = 900;
const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const PROT_CAP = 60,
  DEATH_WEAR = 15;
// нижче 50 % міцності захист слабшає пропорційно; на нулі — не захищає
const suitK = () => (!S.suit ? 0 : S.suit.dur >= 50 ? 1 : S.suit.dur / 50);
const suitP = () => {
  const k = suitK(),
    d = S.suit && SUITS[S.suit.k];
  return d ? { a: d.a * k, r: d.r * k, e: d.e * k, p: d.p * k } : { a: 0, r: 0, e: 0, p: 0 };
};
const repairCost = (k, dur, disc = 0) => Math.ceil(SUITS[k].rep * (100 - dur) * (1 - disc / 100) - 1e-6);
const reprCode = () => mk("REPR", `${MY_ID}.${S.suit.k}.${Math.floor(S.suit.dur)}.${P().repDisc}.${csName()}`);
const breakSuit = () => {
  if (S.suit) {
    log(`Костюм «${SUITS[S.suit.k].n}» зруйновано`);
    evt("suit", "Костюм зруйновано", 0);
    S.suit = null;
  }
};
// на 0 % костюм ще можна відремонтувати; зникає від наступного удару (урон, радіація, викид, смерть)
let WEARC = "Знос костюма";
const wear = x => {
  if (!S.suit) return;
  if (S.suit.dur <= 0) return breakSuit();
  if (x > 0) {
    const w = x * (1 - P().wear / 100);
    S.st.absorbed += x;
    S.suit.dur = Math.max(0, S.suit.dur - w);
    acc("suit", WEARC, -w);
  }
};
// стандартний прайс, однаковий для всіх чотирьох торговців: k — картинка, n — назва в рахунку, s — напис на плитці, p — ціна (₴). Кожен торговець може змінити свій.
