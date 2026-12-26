// ---------- клавіатура телефона: поле, у яке пишуть, завжди видно над нею ----------
if (window.visualViewport) {
  let pad = null;
  const vv = visualViewport,
    fix = () => {
      const kb = innerHeight - vv.height,
        el = document.activeElement,
        box = el && /^(INPUT|TEXTAREA)$/.test(el.tagName) && el.closest(".view,.sale");
      if (pad && (pad !== box || kb < 120)) {
        pad.style.paddingBottom = "";
        pad = null;
      }
      if (kb < 120 || !box || box.id === "v-map") return;
      pad = box;
      box.style.paddingBottom = kb + "px";
      const r = el.getBoundingClientRect();
      if (r.bottom > vv.height - 12 || r.top < 60) el.scrollIntoView({ block: "center" });
    };
  vv.addEventListener("resize", fix);
  document.addEventListener("focusin", () => setTimeout(fix, 60));
  document.addEventListener("focusout", () => setTimeout(fix, 60));
}
document.addEventListener("focusin", e => {
  if (e.target.id === "mkName") $("msheet").classList.add("atop");
});
