// Збірка КПК: src/ → index.html, app.js, app.css, sw.js у корені (їх віддає сайт).
// Запуск: node tools/build.mjs [--preview]     Бібліотеки не потрібні, лише Node.js 18+.
//   без ключа  — гра: index.html, app.js, app.css, sw.js у корені
//   --preview  — показова версія в preview/: та сама гра плюс смужка зі станами (src/preview)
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
const PREVIEW = process.argv.includes("--preview");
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
const GAME_ONLY = ["core/start.js", "core/one-window.js"]; // показову версію відкривають у багатьох вікнах
const code = order.scripts.filter(f => !PREVIEW || !GAME_ONLY.includes(f)).map(f => [`src/js/${f}`, read("src/js/" + f)]);
if (PREVIEW) code.push(["src/preview/hooks.js", read("src/preview/hooks.js")]);
// персонаж не читається або КПК уже відкрито: решта коду, разом із таймерами, не запускається
const at = code.findIndex(([f]) => f === "src/js/core/state.js");
if (at !== 1) throw new Error("core/state.js має йти одразу після core/config.js");
code.splice(at + 1, 0, ["запуск", "if (!readyToPlay()) break boot;"]);
const js = `// ${note}\nboot: {\n${code.map(([f, t]) => `// ===== ${f}\n${t}`).join("\n")}}\n`;
const css = `/* ${note} */\n${order.styles.map(f => `/* ===== src/styles/${f} */\n${read("src/styles/" + f)}`).join("\n")}`;
// номер збірки рахується з вмісту: телефони бачать оновлення, хоча гравцям завжди показано v6. Лише цифри й крапка — так його читає sw.js
const page = files("src/views").map(read).join("") + read("src/index.html") + read("src/sw.js");
const build =
  version +
  "." +
  parseInt(
    crypto
      .createHash("sha1")
      .update(js + css + page)
      .digest("hex")
      .slice(0, 8),
    16,
  );
let html = read("src/index.html")
  .replace(/^ *\{\{view:(\w+)\}\}\n/gm, (_, v) => read(`src/views/${v}.html`))
  .replaceAll("{{version}}", build);

if (PREVIEW)
  html = html
    .replace("<title>КПК Марс v6</title>", "<title>КПК Марс v6 · показова версія</title>")
    .replace(
      /<link rel="stylesheet"/,
      m =>
        read("src/preview/head.html")
          .replaceAll("{{version}}", build)
          .replace(/\n<link.*\n/, "\n") + m,
    )
    .replace(/(<link rel="stylesheet" href="app[^\n]*\n)/, `$1<link rel="stylesheet" href="preview.css?v=${build}">\n`)
    .replace(/<body([^>]*)>/, '<body$1><div id="probe" role="toolbar" aria-label="Показова версія"></div>')
    .replace(/<script src="lib/, m => read("src/preview/start.html") + m)
    .replace("</body>", `<script src="preview.js?v=${build}"></script>\n</body>`);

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
// картинки, чиї назви складає код: костюми й корпуси фракцій (src/js/data/images.js)
const facKeys = [...js.match(/const FAC_KEY = \{(.*?)\}/)[1].matchAll(/: "(\w+)"/g)].map(m => m[1]);
const suitAs = new Function(js.match(/const SUIT_AS = \{[\s\S]*?\n\};/)[0] + "return SUIT_AS")();
const facName = new Function(js.match(/const FAC_KEY = \{.*?\};/)[0] + "return FAC_KEY")();
const composed = new Set(facKeys.map(k => `img/frames/${k}-e.webp`));
for (const [, k] of js.matchAll(/^  (\w+): \{ n: "[^"]+", a: /gm))
  for (const f in facName) composed.add(`img/suits/${k.toLowerCase()}-${suitAs[k]?.[f] || facName[f]}.webp`);
for (const f of composed) if (!fs.existsSync(path.join(ROOT, f))) problems.push(`Немає файла ${f}`);
for (const f of files("img")) if (!all.includes(f) && !composed.has(f)) problems.push(`Картинка ${f} ніде не використовується`);
if (/"d"\s*:\s*"[\w-]{40,}"/.test(all)) problems.push("У коді приватний ключ організатора!");
if (problems.length) fail();

const kb = t => Math.round(Buffer.byteLength(t) / 1024) + " КБ";
if (PREVIEW) {
  fs.rmSync(path.join(ROOT, "preview"), { recursive: true, force: true });
  for (const d of ["img", "fonts", "icons", "lib", "media", "pack"])
    fs.cpSync(path.join(ROOT, d), path.join(ROOT, "preview", d), { recursive: true });
  for (const [f, t] of [
    ["app.js", js],
    ["app.css", css],
    ["index.html", html],
    ["preview.css", read("src/preview/strip.css")],
    ["preview.js", read("src/preview/strip.js")],
    ["manifest.webmanifest", read("manifest.webmanifest")],
  ])
    write("preview/" + f, t);
  console.log(`Показова версія ${version} у preview/: app.js ${kb(js)}, app.css ${kb(css)}`);
  process.exit(0);
}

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
  .replace('"{{version}}"', JSON.stringify(build))
  .replace('"{{assets}}"', JSON.stringify(Object.fromEntries(assets.map(f => [f, hash(f)])), null, 1));

write("app.js", js);
write("app.css", css);
write("index.html", html);
write("sw.js", sw);
console.log(
  `КПК v${version}, збірка ${build}: index.html ${kb(html)}, app.js ${kb(js)}, app.css ${kb(css)}, файлів для офлайну ${assets.length + 3}`,
);

function fail() {
  console.error("Збірку зупинено:\n - " + [...new Set(problems)].join("\n - "));
  process.exit(1);
}
