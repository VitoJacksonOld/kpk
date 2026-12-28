// ---------- запис у сторінку лише тоді, коли щось справді змінилося ----------
// КПК перемальовується щосекунди. Якщо вміст той самий, DOM не чіпаємо: батарея ціла, а натискання не губиться
// (кнопка, яку створили наново під пальцем, клік не отримує).
const txt = (id, t) => {
  const e = $(id),
    s = String(t);
  if (e.textContent !== s) e.textContent = s;
};
const put = (id, html) => {
  const e = $(id);
  if (e.lastHtml === html) return;
  e.lastHtml = html;
  e.innerHTML = html;
};
