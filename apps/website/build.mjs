import { readFileSync as read, writeFileSync as write, cpSync, mkdirSync, readdirSync, rmSync } from 'node:fs'
const text = (f) => read(f, 'utf8')
const dest = 'dist/client/'
mkdirSync('dist/server', { recursive: true })
cpSync('public', dest, { recursive: true })
rmSync(dest + 'entries.js', { force: true })
// Organizer responses only allow inline styles. Keep their font rules in sync with public pages.
const typography = text('public/typography.css')
// Start body and heading downloads during HTML parsing. Keep italics and mono on demand.
const preload = [...typography.matchAll(/url\(["']([^"']+-wght-normal\.woff2)["']\)/g)]
  .map(([, url]) => '<link rel="preload" as="font" href="' + url + '" type="font/woff2" crossorigin>')
  .join('')
const branded = (file) => text(file).replace('<!--COMPASS-->', () => text('compass.svg').trim())
const organizerTemplate = (file) => branded(file).replace('<style>', () => preload + '<style>\n' + typography)
const editor = organizerTemplate('editor.html').replace(
  '/*WRITER*/',
  () => text('writer.bundle.js') + '\n' + text('format.js')
)
new Function(editor.split('<script>')[1].split('</script>')[0])
const migration = JSON.parse(text('migration-v2.json'))
const server = text('worker.mjs')
  .replace('READING_PLAN', () =>
    JSON.stringify([1, 2, 3, 4, 5].map((v) => JSON.parse(text('reading-v' + v + '.json'))))
  )
  .replace('TRAFFIC_CODE', () => text('traffic.mjs'))
  .replace('BASE_ROWS', () => JSON.stringify(migration))
  .replace('LOGIN_TEMPLATE', () =>
    JSON.stringify(organizerTemplate('login.html').replace('OPENAI_MARK', () => text('openai.svg')))
  )
  .replace('ADMIN_HTML', () => JSON.stringify(editor))
const client = ['format.js', 'player.js', 'chronicle.js', 'content.js'].map(text).join('\n')
new Function(client)
new Function(text('public/site.js'))
write(dest + 'content.js', client)
write(dest + 'player.css', text('public/player.css') + '\n' + text('format.css'))
const load = '<link rel="stylesheet" href="/player.css"><script src="/content.js"></script>'
for (const file of readdirSync('public').filter((f) => f.endsWith('.html'))) {
  let s = branded('public/' + file).replace(
    '<title>',
    () => preload + '<style>' + typography + '</style><title>'
  )
  s = s.replace(
    '<nav aria-label="Розділи сайту">',
    '<nav aria-label="Розділи сайту"><a href="/about">Про гру</a>'
  )
  if (file === 'index.html' || file === 'artifacts.html')
    s = s
      .replace('href="styles.css"', 'href="styles.css?catalog=2"')
      .replace('src="site.js"', 'src="site.js?catalog=2"')
  if (file === 'timeline.html')
    s = s
      .replace(
        '<script>',
        load +
          '<script>Promise.resolve(window.marsContent).finally(window.finishChronicleLoad).then(()=>{if(!window.marsContent)return;'
      )
      .replace(
        '<main>',
        `<script>
  window.finishChronicleLoad=()=>document.documentElement.classList.remove('loading-chronicle')
  document.documentElement.classList.add('loading-chronicle')
  setTimeout(window.finishChronicleLoad,16000)
  </script><main>`
      )
      .replace('</script></html>', '})</script></html>')
  else if (file === 'encyclopedia.html') s = s.replace('<script src="entries.js"></script>', load)
  else if (
    ['index.html', 'article.html', 'artifacts.html', 'factions.html', 'map.html', 'game-4.html'].includes(
      file
    )
  )
    s = s.replace('</body>', load + '</body>')
  s = s.replace(/<\/head>|<body\b|<title>/i, (m) => '<script defer src="/traffic.js"></script>' + m)
  if (!s.includes('/traffic.js')) throw Error(file)
  write(dest + file, s)
}

write(dest + 'search.js', 'marsContent.then(()=>{\n' + text('public/search.js') + '\n})')

const templates = {}
const pages = {
  index: [
    'Закритий сектор — сюжетний страйкбол під Києвом',
    'Зона зі світу S.T.A.L.K.E.R. дісталася М.А.Р.С. Дізнайтеся, як проходить рольова гра під Києвом, оберіть фракцію та перегляньте хроніку Сектору.'
  ],
  timeline: ['Хроніка Сектору', 'Події ігор та історії фракцій Сектору від аварії до останньої гри.'],
  artifacts: ['Артефакти', 'Каталог артефактів Сектору та їхніх властивостей.'],
  encyclopedia: ['Енциклопедія', 'Персонажі, угруповання, локації й досліди Сектору.'],
  rules: ['Правила гри', 'Правила участі у страйкбольній рольовій грі М.А.Р.С.'],
  map: ['Мапа Сектору', 'Локації та межі ігрового Сектору.'],
  factions: ['Фракції', 'Угруповання Сектору й вимоги до одягу учасників.'],
  'game-4': ['Гра 4', 'Події 13 грудня 2026 року в Секторі.'],
  article: []
}
const discovery = text('discover.mjs')
const meta = new Function(discovery.replace('PUBLIC_TEMPLATES', '{}') + '\nreturn metadata')()
for (const [key, [title, desc]] of Object.entries(pages)) {
  const path = key === 'index' ? '/' : '/' + key,
    file = dest + key + '.html'
  let s = text(file)
  if (key === 'index')
    s = s
      .replace(
        '<title>',
        '<meta name="google-site-verification" content="D_-qpopzvgygVUweVAhjfovCTo0Q9jFCAzOLp6GaTEU"><meta name="msvalidate.01" content="1827D0BF28FA58CCB38E6E6903FBCBBC"><title>'
      )
      .replace('</footer>', '<div class="wrap"><a href="/about">Про гру</a></div></footer>')
  templates[path] = title ? meta(s, path, title, desc) : s
  rmSync(file)
}
templates['/about'] = templates['/article'].replace(
  '<a href="/about">Про гру</a>',
  '<a href="/about" class="current" aria-current="page">Про гру</a>'
)
for (const file of readdirSync(dest)) if (/^entry-.*\.html$/.test(file)) rmSync(dest + file)
write(
  'dist/server/index.js',
  server +
    '\n' +
    text('format.js') +
    '\n' +
    discovery.replace('PUBLIC_TEMPLATES', () => JSON.stringify(templates))
)

write(dest + 'recordings.js', text('player.js'))
