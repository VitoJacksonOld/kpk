// Збірка КПК: src/ → index.html, app.js, app.css, sw.js у корені (їх віддає сайт).
// Запуск: node tools/build.mjs     Бібліотеки не потрібні, лише Node.js 18+.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import crypto from "node:crypto";

const ROOT = path.resolve(import.meta.dirname ?? path.dirname(new URL(import.meta.url).pathname), "..");
const read = f => fs.readFileSync(path.join(ROOT, f), "utf8");
const write = (f, t) => fs.writeFileSync(path.join(ROOT, f), t);
const files = dir =>
  fs
    .readdirSync(path.join(ROOT, dir), { withFileTypes: true })
    .flatMap(e => (e.isDirectory() ? files(`${dir}/${e.name}`) : [`${dir}/${e.name}`]))
    .sort();
const problems = [];
const order = JSON.parse(read("src/order.json"));
const version = read("src/js/core/config.js").match(/KPK_VER = "([\d.]+)"/)[1];

// файл лежить у папці, але його забули в order.json (або навпаки)
for (const [dir, list] of [
  ["src/js", order.scripts],
  ["src/styles", order.styles],
]) {
  const have = files(dir).map(f => f.slice(dir.length + 1));
  have.filter(f => !list.includes(f)).forEach(f => problems.push(`${dir}/${f} немає в order.json`));
  list.filter(f => !have.includes(f)).forEach(f => problems.push(`order.json: файла ${dir}/${f} не існує`));
}
if (problems.length) fail();

// ---- код: усі файли в одному блоці { }, тому бачать одне одного й не чіпають window
const note = "Зібрано автоматично з src/. Не правити тут: зміни зникнуть. Див. README.md";
const js = `// ${note}\n{\n${order.scripts.map(f => `// ===== src/js/${f}\n${read("src/js/" + f)}`).join("\n")}}\n`;
const css = `/* ${note} */\n${order.styles.map(f => `/* ===== src/styles/${f} */\n${read("src/styles/" + f)}`).join("\n")}`;
const html = read("src/index.html")
  .replace(/^ *\{\{view:(\w+)\}\}\n/gm, (_, v) => read(`src/views/${v}.html`))
  .replaceAll("{{version}}", version);

// ---- перевірки
try {
  new vm.Script(js, { filename: "app.js" });
} catch (e) {
  problems.push("Помилка в коді: " + e.stack.split("\n").slice(0, 3).join(" "));
}
const ids = new Set([...(html + js).matchAll(/\bid="([\w-]+)"/g)].map(m => m[1]));
for (const [, id] of js.matchAll(/\$\("([\w-]+)"\)/g)) if (!ids.has(id)) problems.push(`Код шукає елемент #${id}, а його немає в розмітці`);
const all = js + css + html;
for (const [f] of all.matchAll(/\b(?:img|fonts|media|lib|icons)\/[\w./-]+\.\w+/g))
  if (!fs.existsSync(path.join(ROOT, f))) problems.push(`Немає файла ${f}`);
const themes = [...js.matchAll(/themeArt\("(\w+)"/g)].map(m => `img/themes/${m[1]}/`);
for (const f of files("img"))
  if (!all.includes(f) && !themes.some(t => f.startsWith(t))) problems.push(`Картинка ${f} ніде не використовується`);
if (/"d"\s*:\s*"[\w-]{40,}"/.test(all)) problems.push("У коді приватний ключ організатора!");
if (problems.length) fail();

// ---- офлайн-кеш: список файлів із відбитками, щоб телефон докачував лише змінене
const hash = f =>
  crypto
    .createHash("sha1")
    .update(fs.readFileSync(path.join(ROOT, f)))
    .digest("hex")
    .slice(0, 8);
const assets = [
  "manifest.webmanifest",
  "lib/qr.js",
  "media/controller.mp3",
  ...files("icons"),
  ...files("fonts").filter(f => f.endsWith(".woff2")),
  ...files("img"),
];
const sw = read("src/sw.js")
  .replace('"{{version}}"', JSON.stringify(version))
  .replace('"{{assets}}"', JSON.stringify(Object.fromEntries(assets.map(f => [f, hash(f)])), null, 1));

write("app.js", js);
write("app.css", css);
write("index.html", html);
write("sw.js", sw);
const kb = t => Math.round(Buffer.byteLength(t) / 1024) + " КБ";
console.log(`КПК ${version}: index.html ${kb(html)}, app.js ${kb(js)}, app.css ${kb(css)}, файлів для офлайну ${assets.length + 3}`);

function fail() {
  console.error("Збірку зупинено:\n - " + [...new Set(problems)].join("\n - "));
  process.exit(1);
}
