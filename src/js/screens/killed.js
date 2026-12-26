// ---------- «Мене вбили» (кулі датчик не бачить — гравець тисне сам) ----------
$("killed").onclick = () => {
  if (S.dead) return;
  unlock();
  $("killAsk").hidden = false;
};
$("killNo").onclick = () => {
  $("killAsk").hidden = true;
};
$("killYes").onclick = () => {
  $("killAsk").hidden = true;
  if (S.dead) return;
  S.hp = 0;
  die("Убитий у бою");
  save();
  draw();
};
