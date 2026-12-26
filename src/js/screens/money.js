// --- екран «Рахунок» ---
$("mPay").onclick = () => scanLive(d => scanIn(d));
$("mGet").onclick = () => billOpen(0, "");
$("mIdGo").onclick = () => {
  const id = $("mId").value.trim().toUpperCase();
  $("mIdErr").textContent = "";
  if (!/^[A-Z2-9]{4,5}$/.test(id)) return ($("mIdErr").textContent = "ID має 5 латинських літер і цифр");
  if (id === MY_ID) return ($("mIdErr").textContent = "Це твій власний ID");
  $("mId").value = "";
  payOpen({ to: id, name: (S.ppl || []).find(x => x.id === id)?.cs || "", amt: 0, bill: 0, what: "" });
};
$("mPpl").onclick = e => {
  const b = e.target.closest("[data-pp]"),
    p = b && (S.ppl || []).find(x => x.id === b.dataset.pp);
  if (p) payOpen({ to: p.id, name: p.cs, amt: 0, bill: 0, what: "" });
};
$("mOut").onclick = e => {
  const b = e.target.closest("[data-ot]"),
    o = b && (S.outs || []).find(x => x.n === +b.dataset.ot);
  if (o) payShow(o);
};
let mKey = "";
function drawMoney() {
  const k = JSON.stringify([S.ppl, (S.outs || []).slice(0, 5).map(o => [o.n, o.sent])]);
  if (k === mKey) return;
  mKey = k;
  $("mPpl").innerHTML = (S.ppl || []).length
    ? `<div class="grp">Заплатити ще раз</div><div class="ppl">${S.ppl.map(p => `<button class="btn" type="button" data-pp="${esc(p.id)}">${esc(p.cs || p.id)}</button>`).join("")}</div>`
    : "";
  $("mOut").innerHTML = (S.outs || []).length
    ? `<div class="grp">Останні платежі</div>` +
      S.outs
        .slice(0, 5)
        .map(
          o =>
            `<div class="tx" style="align-items:center"><span>${o.t} · ${o.amt} ₴ · ${esc(o.name || o.to)}<br><small style="color:${o.sent ? "var(--ok)" : "var(--or2)"}">${o.sent ? "надіслано через інтернет ✓" : "покажи QR отримувачу або дочекайся інтернету"}</small></span><button class="btn" type="button" data-ot="${o.n}" style="min-height:40px;padding:4px 12px">QR</button></div>`,
        )
        .join("")
    : "";
}
