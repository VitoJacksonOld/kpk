// ---- вікна «Так / Ні» й повідомлення: власні, бо системні закриті у вбудованій сторінці ----
function sure(tx, yes) {
  $("sureT").textContent = tx;
  $("sureBox").hidden = false;
  $("sureY").onclick = () => {
    $("sureBox").hidden = true;
    yes();
  };
}
$("sureN").onclick = () => {
  $("sureBox").hidden = true;
};
function alert(tx) {
  showRes({ e: String(tx), msg: 1 });
}
function prompt(tx, v) {
  showRes({ ok: tx + "\n" + v, msg: 1 });
}
$("svcPass").addEventListener("keydown", e => {
  if (e.key === "Enter") $("svcLogin").click();
});

// ---- фігура костюма: дотик відкриває екіпіювання, ремонт уже там ----
$("suitPic").onclick = () => document.querySelector("#v-state .psu").click();
