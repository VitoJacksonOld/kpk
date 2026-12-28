// ---- звуки кнопок ----
$("sndRow").onclick = () => {
  S.snd = S.snd === 0 ? 1 : 0;
  save();
  stSync();
  if (S.snd) tone(1500, 0.03, "triangle", 0.05);
};
document.addEventListener(
  "click",
  e => {
    const b = e.target.closest("button, .mrow, [data-go]");
    if (!b || S.snd === 0 || b.disabled || !b.closest("#scr")) return;
    if (b.closest("#bnav")) tone(980, 0.03, "triangle", 0.05);
    else if (b.matches(".am, .rd")) [1250, 1700].forEach((f, i) => tone(f, 0.035, "triangle", 0.05, i * 0.045));
    else tone(1500, 0.022, "triangle", 0.045);
  },
  true,
);
ntDraw();
