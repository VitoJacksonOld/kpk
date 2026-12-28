// ---- жести ----
{
  const scr = $("scr");
  let g = null;
  scr.addEventListener(
    "touchstart",
    e => {
      g = null;
      if (e.touches.length !== 1 || !S.prof.reg) return;
      const t = e.touches[0],
        c = q => e.target.closest(q),
        y0 = document.querySelector(".top").getBoundingClientRect().bottom,
        v = $("v-" + cur);
      let z = "";
      if (c("#ntB")) z = "ban";
      else if (c("#ntL .nt")) z = "row";
      else if (c("#ntSh")) z = "nt";
      else if (c(".sale, .kask, .rsk, .dead, #v-reg")) return;
      else if (c(".top") || (t.clientY < y0 + 56 && !c(".mapwrap") && v && v.scrollTop <= 0)) z = "top";
      else if (c("#bnav")) z = "nav";
      else if (c("#char")) z = "char";
      else return;
      g = { z, x: t.clientX, y: t.clientY, el: z === "row" ? c(".nt") : z === "ban" ? $("ntB") : null };
    },
    { passive: true },
  );
  scr.addEventListener(
    "touchmove",
    e => {
      if (!g || !g.el) return;
      const t = e.touches[0],
        dx = t.clientX - g.x,
        dy = t.clientY - g.y;
      if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
        g.el.style.transform = `translateX(${dx}px)`;
        g.el.style.opacity = Math.max(0.2, 1 - Math.abs(dx) / 260);
      }
    },
    { passive: true },
  );
  const end = e => {
    if (!g) return;
    const { z, x, y, el } = g,
      t = e.changedTouches[0],
      dx = t.clientX - x,
      dy = t.clientY - y,
      side = Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.4,
      up = dy < -40 && -dy > Math.abs(dx) * 1.3,
      dn = dy > 50 && dy > Math.abs(dx) * 1.3;
    g = null;
    if (el) el.style.transform = el.style.opacity = "";
    if (e.type === "touchcancel") return;
    if (z === "row" && side) return ntDrop(el.dataset.n);
    if (z === "ban" && (side || up)) {
      $("ntB").classList.remove("on");
      return ntDrop($("ntB").dataset.n);
    }
    if (z === "nt" && up && $("ntL").scrollTop + $("ntL").clientHeight >= $("ntL").scrollHeight - 2) return shClose();
    if (z === "top" && dn) return ntOpen();
    if (z === "nav" && up) return mdOpen();
    if (z === "char" && side && !S.tac) chFlip(!$("char").classList.contains("bk"));
  };
  scr.addEventListener("touchend", end, { passive: true });
  scr.addEventListener("touchcancel", end, { passive: true });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape") shClose();
  });
}
