// ---------- торговець ----------
const tmsg = (ok, err) => {
  $("tOk").textContent = ok || "";
  $("tErr").textContent = err || "";
};
$("pay").onclick = () => {
  const a = Math.floor(+$("kAmt").value);
  if (!(a > 0)) return tmsg("Вкажи суму");
  if (S.bal < a) return tmsg(`У касі лише ${S.bal} ₴`);
  S.bal -= a;
  hist(-a, "Знято з каси");
  tmsg(`Знято ${a} ₴`);
  save();
  draw();
};
$("credit").onclick = () => {
  const a = Math.floor(+$("kAmt").value);
  if (!(a > 0)) return tmsg("Вкажи суму");
  S.bal += a;
  hist(a, "Поповнення каси");
  tmsg(`Поповнено на ${a} ₴`);
  save();
  draw();
};
