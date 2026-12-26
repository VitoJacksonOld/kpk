// ---------- коди (демо: підпис спрощений) ----------
const KINDS = {
  MRK: "Мітки гравця",
  FMP: "Мапа фракції",
  ORD: "Наказ",
  KICK: "Виключення з фракції",
  DEP: "Заступник лідера",
  ORG: "Режим організатора",
  SUM: "Підсумок гравця",
  BILL: "Рахунок на оплату",
  ID: "ID гравця",
  LEAD: "Призначення лідера",
  JOIN: "Прийняття у фракцію",
  SUIT: "Костюм",
  REPR: "Костюм на ремонт",
  RPR: "Ремонт костюма",
  HAND: "Здача завдання",
  QRWD: "Нагорода за завдання",
  MED50: "Звичайна аптечка",
  MED75: "Армійська аптечка",
  SCI: "Наукова аптечка",
  ANTI: "Антирад",
  VODKA: "Чарка горілки",
  ANABIO: "Анабіотик",
  NOTE: "Запис",
  QST: "Завдання",
  QSTEP: "Точка завдання",
  PAY: "Переказ",
};
const MY_ID = (() => {
  try {
    let v = localStorage.getItem("kpk-mars-id");
    if (!v) {
      const a = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
      v = Array.from(crypto.getRandomValues(new Uint8Array(5)), x => a[x % 32]).join("");
      localStorage.setItem("kpk-mars-id", v);
    }
    return v;
  } catch {
    return "K7F2";
  }
})();
const FACS = ["Вільні", "Привид", "Х.І.М.І.К.", "Бандити", "Долг", "Воля", "МСОП"];
// аватарки сталкерів (зображення, вбудовані у файл)
