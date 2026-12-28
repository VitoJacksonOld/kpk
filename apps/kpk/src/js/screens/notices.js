// ---- сповіщення ----
// власні дії гравця не дублюються: їхній результат він щойно бачив у вікні
const NT_OWN =
  /використано$|^Вколото|^Профіль оновлено|^Позивний змінено|^Реєстрація|^Симулятор|^Вдягнуто|^Завдання фракції:|^Завдання лідера виконано|^Прийнято у|^Виключено з фракції:|^Покинув|^Досягнення|^Ти — /;
const NT_K = [
  [/^Завдання від лідера/, "journal", "ord"],
  [/^Інформація від/, "notes", "note"],
  [/завдання|^Виконано|: етап /i, "journal", "quest"],
  [/запис/i, "notes", "note"],
  [/^Отримано .*₴/, "money", "money"],
  [/мітк|мапу/i, "map", "map"],
  [/викид|контролер|^☠|мертв|убит/i, "events", "bad"],
];
const NT_I = {
  ord: '<path d="M4 10v4h3l9 5V5l-9 5zM19 9.500v5"/>',
  quest: '<path d="M6 3h12v18H6zM9 8h6M9 12h6M9 16h4"/>',
  note: '<path d="M4 5h16v14H4zM4 10h16M9 14h6"/>',
  money: '<circle cx="12" cy="12" r="8.500"/><path d="M10 8v8M14.500 8L10 12l4.500 4"/>',
  map: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14"/>',
  bad: '<path d="M12 3L22 20H2zM12 9v5M12 17v.500"/>',
  any: '<circle cx="12" cy="12" r="8.500"/><path d="M12 11v5M12 8v.500"/>',
};
const ntIc = k => `<svg viewBox="0 0 24 24">${NT_I[k] || NT_I.any}</svg>`;
let ntT = 0;
function ntAdd(m) {
  if (simQuiet || NT_OWN.test(m)) return;
  const [, go, k] = NT_K.find(q => q[0].test(m)) || [0, "events", "any"],
    n = { id: mId(), t: hhmm(), x: String(m).replace(/^☠ /, ""), go, k, nw: 1 };
  S.ntf = [n, ...(S.ntf || [])].slice(0, 40);
  setTimeout(() => {
    ntDraw();
    // банер не потрібен, коли гравець уже бачить вікно з результатом або сам екран цієї події
    if (!$("resBox").hidden || document.querySelector(".sale:not([hidden])") || S.dead || cur === go || !$("ntSh").hidden) return;
    $("ntB").innerHTML = `${ntIc(k)}<span>${esc(n.x)}</span>`;
    $("ntB").dataset.n = n.id;
    $("ntB").style.transform = "";
    $("ntB").classList.add("on");
    clearTimeout(ntT);
    ntT = setTimeout(() => $("ntB").classList.remove("on"), 5000);
  }, 60);
}
function ntDrop(id) {
  S.ntf = (S.ntf || []).filter(n => n.id !== id);
  save();
  ntDraw();
}
function ntDraw() {
  const L = S.ntf || [],
    nw = L.filter(n => n.nw).length;
  $("ntC").textContent = nw > 9 ? "9+" : nw || "";
  $("ntBell").classList.toggle("has", !!nw);
  $("ntL").innerHTML =
    L.map(
      n =>
        `<div class="nt${n.nw ? " nw" : ""}" data-n="${n.id}">${ntIc(n.k)}<button type="button" data-nopen><b>${esc(n.x)}</b><small>${n.t}</small></button><button type="button" class="nx" data-nx aria-label="Прибрати">✕</button></div>`,
    ).join("") || `<div class="nte">Нових сповіщень немає</div>`;
  $("ntAll").hidden = !L.length;
}
const shOpen = id => {
    $("ntB").classList.remove("on");
    $(id).hidden = false;
  },
  shClose = () => {
    if (!$("ntSh").hidden) {
      (S.ntf || []).forEach(n => (n.nw = 0));
      save();
    }
    $("ntSh").hidden = true;
    ntDraw();
  };
const ntOpen = () => {
  ntDraw();
  shOpen("ntSh");
};
const ntGo = id => {
  const n = (S.ntf || []).find(q => q.id === id);
  if (!n) return;
  shClose();
  ntDrop(id);
  $("ntB").classList.remove("on");
  if (n.go === "notes") nOpen = false;
  if (n.go === "journal") jOpen = false;
  tab(n.go);
};
$("ntBell").onclick = ntOpen;
$("ntB").onclick = () => ntGo($("ntB").dataset.n);
$("ntAll").onclick = () => {
  S.ntf = [];
  save();
  shClose();
};
$("ntL").onclick = e => {
  const r = e.target.closest("[data-n]");
  if (!r) return;
  if (e.target.closest("[data-nx]")) return ntDrop(r.dataset.n);
  if (e.target.closest("[data-nopen]")) ntGo(r.dataset.n);
};

const mdOpen = () => tab("more");
$("ntSh").addEventListener("click", e => {
  if (e.target === $("ntSh") || e.target.closest("[data-shx]")) shClose();
});
