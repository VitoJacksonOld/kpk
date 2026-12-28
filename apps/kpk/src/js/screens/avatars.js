const AV_IMG = {
  a1: "img/avatars/a1.webp",
  a2: "img/avatars/a2.webp",
  a3: "img/avatars/a3.webp",
  a4: "img/avatars/a4.webp",
  a5: "img/avatars/a5.webp",
  a6: "img/avatars/a6.webp",
  a7: "img/avatars/a7.webp",
  a8: "img/avatars/a8.webp",
  a9: "img/avatars/a9.webp",
  a10: "img/avatars/a10.webp",
};
const AVATARS = Object.keys(AV_IMG).map(id => ({ id }));
const avUrl = id => AV_IMG[id] || AV_IMG.a1;
const profImg = p => p.photo || (p.avatar ? avUrl(p.avatar) : "");
function avGrid(el, getSel, onPick) {
  el.innerHTML = AVATARS.map(
    a =>
      `<button type="button" data-av="${a.id}" class="${getSel() === a.id ? "on" : ""}" style="background-image:url('${avUrl(a.id)}')" aria-label="Аватар ${a.id.slice(1)}"></button>`,
  ).join("");
  el.onclick = e => {
    const b = e.target.closest("[data-av]");
    if (!b) return;
    onPick(b.dataset.av);
    avGrid(el, getSel, onPick);
  };
}
const csName = () =>
  S.prof.cs ? S.prof.cs + ((S.prof.old || []).length ? " «" + S.prof.old[S.prof.old.length - 1] + "»" : "") : "Без позивного";
