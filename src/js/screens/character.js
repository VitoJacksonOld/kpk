// ---- блок «Персонаж»: проведи вбік — зворотний бік з останніми змінами ----
const chFlip = v => {
  const c = $("char");
  if (v) {
    const N = { hp: ["здоров'я", 1], rad: ["радіація", -1], suit: ["костюм", 1] };
    $("chB").innerHTML =
      `<b class="cht">Останні зміни</b>` +
      (S.ev
        .slice(0, 5)
        .map(x => {
          const g = !x.d ? "" : x.d * N[x.k][1] > 0 ? "good" : "bad";
          return `<div class="chr ${g}"><i>${x.t}</i><span>${esc(x.x)}</span><b>${x.d ? (x.d > 0 ? "+" : "−") + Math.abs(x.d) + " %" : ""}</b></div>`;
        })
        .join("") || `<div class="chr"><span>Подій ще немає</span></div>`);
  }
  c.classList.toggle("bk", v);
  c.classList.remove("fl");
  void c.offsetWidth;
  c.classList.add("fl");
};
