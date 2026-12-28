// ---------- журнал ----------
const MED_IMG = {
  ANTI: "img/items/anti.webp",
  VODKA: "img/items/vodka.webp",
  ANABIO: "img/items/anabio.webp",
  MED50: "img/items/med50.webp",
  MED75: "img/items/med75.webp",
  SCI: "img/items/sci.webp",
};
const COIN_IMG = "img/items/coin.webp";
const SUIT_IMG = {
  JACK: "img/suits/jack.webp",
  STALK: "img/suits/stalk.webp",
  MIL: "img/suits/mil.webp",
  SCI: "img/suits/sci.webp",
  EXO: "img/suits/exo.webp",
};
// ---- вигляд фракції: img/frames/<ключ>-*.webp (корпус), img/suits/<костюм>-<ключ>.webp ----
const FAC_KEY = { Вільні: "free", Привид: "ghost", "Х.І.М.І.К.": "chem", Бандити: "bandit", Долг: "duty", Воля: "will", МСОП: "msop" };
// фракції, що носять чужий вигляд костюма: решта мають власне фото
const SUIT_AS = {
  SCI: { Привид: "duty", "Х.І.М.І.К.": "will" },
  EXO: { Привид: "free", "Х.І.М.І.К.": "free" },
};
const suitImg = (k, f = S.faction || "Вільні") => `img/suits/${k.toLowerCase()}-${(SUIT_AS[k] || {})[f] || FAC_KEY[f]}.webp`,
  emblemImg = (f = S.faction || "Вільні") => `img/frames/${FAC_KEY[f]}-e.webp`;
