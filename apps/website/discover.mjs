const rootURL = 'https://mars.kyiv.ua'
const templates = PUBLIC_TEMPLATES
const escapeText = (s) =>
  String(s ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
const route = (e) =>
  '/' +
  (e.artifact
    ? 'artifact-' + e.id.replace(/^artifact-/, '')
    : e.cat
      ? (e.id.startsWith('new-') ? 'entry-' : '') + e.id.replace(/\.html$/, '')
      : 'event-' + e.id)
const categoriesPublic = {
  people: 'Персонажі',
  groups: 'Угруповання',
  relics: 'Артефакти',
  places: 'Локації',
  science: 'Наука',
  sector: 'Сектор',
  mutants: 'Мутанти',
  events: 'Події'
}
const intro = [
  '«Закритий сектор» — постапокаліптична рольова гра з елементами страйкболу під Києвом. Ви граєте за одну з чотирьох фракцій, а історія триває від гри до гри.',
  'Уявіть, що ви знайшли в ангарі ключ і клаптик мапи. Можна продати знахідку, розпитати про неї Інформатора в Барі або разом зі своєю групою пошукати двері, до яких підійде ключ.',
  'М.А.Р.С. — Міжнародний автономний ремонтний сектор. Після аварії 18 липня 2025 року промзона опинилася в ізоляції. Тепер у покинутих лабораторіях шукають сліди давніх дослідів, а над ангарами дедалі частіше тремтить повітря. Зона дісталася й сюди.'
]
const faq = [
  [
    'Це рольовка за «Сталкером»?',
    'Так. Після останньої гри світи М.А.Р.С. і S.T.A.L.K.E.R. об’єдналися. Якщо ви любите сталкерстрайк, тепер можна зіграти у знайомій вам Зоні. Фракції Сектору увійдуть до складу угруповань зі «Сталкера».',
    '/timeline',
    'Хроніка Сектору'
  ],
  [
    'Як поєднуються рольова гра і страйкбол?',
    'Уявіть, що до сховку першою дісталася інша фракція. Можна влаштувати засідку, запропонувати обмін або продати координати її суперникам. Ви вирішуєте, як діяти, і відіграєте свого персонажа наживо. Такий формат називають LARP.'
  ],
  [
    'З чого почати, якщо я вперше в Секторі?',
    'Перегляньте правила й описи фракцій. Коли визначитеся з угрупованням, перевірте його дрескод і знайдіть на мапі свою базу та Бар. Щоб дізнатися, що відбувається зараз, почніть з останніх подій у хроніці.',
    '/rules#section-1',
    'Як влаштована гра'
  ],
  [
    'Як зареєструватися на гру?',
    'Порядок реєстрації може змінюватися від гри до гри. Перевірте анонс тієї гри, на яку хочете потрапити.'
  ],
  [
    'Які є фракції й де їхні бази?',
    'Привиди базуються в Адмінці, Хіміки — у Цитаделі, Бандити — в Барі на Околицях, а Вільні — на Маяку. Там же, на базі Вільних, працює Мобільна наукова експедиція.',
    '/factions',
    'Історія та дрескод фракцій'
  ],
  [
    'Що означають кольори на мапі?',
    'Зеленим позначено бази фракцій, жовтим — ігрову територію. У червону зону заходити заборонено. Мапу можна збільшити на телефоні або завантажити у форматі PDF для друку.',
    '/map',
    'Мапа Сектору'
  ],
  [
    'Де шукати інформацію про завдання?',
    'У Барі Лиса зазвичай можна зустріти Інформатора. Підказки трапляються й у сховках. Документ, ключ або частина мапи можуть підказати, де продовжити пошуки.',
    '/encyclopedia',
    'Енциклопедія Сектору'
  ],
  [
    'Як упізнати сховок?',
    'Шукайте жовту стрічку. Нею позначають сумку, ящик або навіть цілу кімнату. Усередині можуть бути ігрові гроші, документи чи предмети для завдання.',
    '/rules#section-6',
    'Правила пошуку й торгівлі'
  ],
  [
    'Кому продати знахідку?',
    'В Адмінці торгує Сівий, у Цитаделі — Менделєєв. Кожен торговець має свої ціни й купує лише певні товари. Гравці також можуть передавати одне одному гроші та речі.'
  ],
  [
    'Що означає стрічка на товарі?',
    'Найвищу ціну мають предмети із синьою стрічкою. За предмети із зеленою дають менше, а найдешевші — без стрічки. Жовта стрічка вказує на сам сховок.',
    '/rules#section-6',
    'Як працює ігрова економіка'
  ],
  [
    'Що робити, коли оголосили викид?',
    'Почувши попередження по рації, прямуйте до грінзони. Дочекайтеся повідомлення про закінчення викиду. Якщо не встигли сховатися, за правилами гри доведеться залишити здобич на місці й повернутися на мертвяк.',
    '/rules#section-11',
    'Правила викидів'
  ],
  [
    'Чи впливають дії гравців на наступну гру?',
    'Так. Наприклад, Хіміки знайшли Філософський камінь і продали його Менделєєву. З цієї угоди почалася їхня співпраця. Відтоді Менделєєв постачає Хіміків.',
    '/timeline#game-3',
    'Події третьої гри'
  ],
  [
    'Як простежити історію своєї фракції?',
    'Відкрийте хроніку й знайдіть лінію свого угруповання. Лінії з’єднуються там, де в події брали участь кілька фракцій. Натисніть на назву події, щоб прочитати її історію, або на книжку, щоб відкрити короткий епізод.',
    '/timeline',
    'Хроніка Сектору'
  ],
  [
    'Де подивитися, як виглядають артефакти?',
    'У каталозі можна знайти артефакт за назвою. Відкрийте його картку, щоб роздивитися знахідку й прочитати про її властивості.',
    '/artifacts',
    'Каталог артефактів'
  ]
]
function aboutBody() {
  return (
    intro.map((p) => '<p>' + escapeText(p) + '</p>').join('') +
    '<h2>Часті запитання</h2>' +
    faq
      .map(
        ([q, a, url, label]) =>
          '<h3 class="mars-h3">' +
          escapeText(q) +
          '</h3><p>' +
          escapeText(a) +
          (url ? ' <a href="' + escapeText(url) + '">' + escapeText(label) + '</a>' : '') +
          '</p>'
      )
      .join('')
  )
}
function element(tag) {
  const children = []
  return {
    append(...nodes) {
      for (const n of nodes) {
        if (typeof n === 'object') n.parentNode = this
        children.push(n)
      }
    },
    replaceChildren() {
      children.length = 0
    },
    toString() {
      return (
        '<' +
        tag +
        (this.href ? ' href="' + escapeText(this.href) + '"' : '') +
        (this.className ? ' class="' + escapeText(this.className) + '"' : '') +
        '>' +
        children.map((n) => (typeof n === 'string' ? escapeText(n) : String(n))).join('') +
        '</' +
        tag +
        '>'
      )
    }
  }
}
function metadata(page, path, name, desc, details = {}, img) {
  const esc = escapeText,
    url = rootURL + path,
    description = desc.replace(/\s+/g, ' ').slice(0, 175)
  const graph = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    url,
    name,
    description,
    inLanguage: 'uk',
    isPartOf: { '@type': 'WebSite', name: 'М.А.Р.С.', url: rootURL + '/' },
    ...details
  }
  const head =
    '<title>' +
    esc(name) +
    ' · М.А.Р.С.</title><link rel="canonical" href="' +
    esc(url) +
    '"><meta name="description" content="' +
    esc(description) +
    '"><meta property="og:url" content="' +
    esc(url) +
    '"><meta property="og:title" content="' +
    esc(name) +
    '"><meta property="og:description" content="' +
    esc(description) +
    '">' +
    (img ? '<meta property="og:image" content="' + esc(new URL(img, rootURL).href) + '">' : '') +
    '<script type="application/ld+json">' +
    JSON.stringify(graph).replaceAll('<', '\\u003c') +
    '</script>'
  return page.replace(/<title>.*?<\/title>/, () => head)
}
function eventTrail(events, focus) {
  if (!events.length) return ''
  const colors = {
    Привиди: '#70b8ff',
    Хіміки: '#ff8877',
    Бандити: '#eac076',
    Вільні: '#b6d79b',
    Дикі: '#bd895e',
    Спокій: '#c6a7e9'
  }
  const tint = (g) => (Object.hasOwn(colors, g) ? colors[g] : '#efbc70')
  const book =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6Q8 3 2 4v15q6-1 10 2 4-3 10-2V4q-6-1-10 2v15"/></svg>'
  const arrow = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16m-7-7 7 7-7 7"/></svg>'
  const chapters = Object.entries(Object.groupBy(events, (e) => e.period)).map(([period, items]) => {
    const cards = items
      .map((e) => {
        const minor = e.kind === 'minor',
          img = e.photo || e.img
        const groups = (e.groups || [])
          .filter((g) => g !== focus)
          .map((g) => '<span style="color:' + tint(g) + '">' + escapeText(g) + '</span>')
          .join(' · ')
        const art = !minor && img ? '<img loading="lazy" alt="" src="' + escapeText(img) + '">' : ''
        return (
          '<a class="episode' +
          (minor ? ' side-story' : '') +
          '" href="' +
          escapeText(route(e)) +
          '">' +
          '<i aria-hidden="true">' +
          (minor ? book : '') +
          '</i>' +
          art +
          '<div><strong>' +
          escapeText(e.title) +
          '</strong>' +
          (groups ? '<small>' + groups + '</small>' : '') +
          '</div>' +
          arrow +
          '</a>'
        )
      })
      .join('')
    return '<section class="chapter"><h3>' + escapeText(period) + '</h3>' + cards + '</section>'
  })
  return (
    '<section class="journey" style="--ink:' +
    tint(focus) +
    '"><h2>У хроніці</h2>' +
    chapters.join('') +
    '</section>'
  )
}
async function recordAgent(request, env, ctx) {
  const agent = agentName(request)
  if (agent && request.method === 'GET') {
    const task = countAgent(env.BUCKET, agent).catch(() => {})
    if (ctx?.waitUntil) ctx.waitUntil(task)
    else await task
  }
}
function articleParent(e) {
  const parent = e ? (e.artifact ? '/artifacts' : e.cat ? '/encyclopedia?cat=' + e.cat : '/timeline') : '/'
  return parent
}
function articleLinks({ e, rows, related, esc, anchor }) {
  const faction = {
    'entry-ghost.html': ['Привиди', '«Привид»'],
    'entry-chemist.html': ['Хіміки', '«Х.І.М.І.К.»'],
    'entry-bandits.html': ['Бандити', 'Бар на Околицях'],
    'entry-free.html': ['Вільні', 'Маяк'],
    'entry-wilds.html': ['Дикі'],
    'entry-peace.html': ['Спокій']
  }[e?.id]
  const people = faction?.[1] ? rows.filter((o) => o.cat === 'people' && o.group === faction[1]) : []
  const events = e?.cat
    ? rows.filter((o) => o.period && (related.includes(o) || (faction && o.groups?.includes(faction[0]))))
    : []
  const rank = (p) => Number(p.match(/\d+/)?.[0] || 0) + (p.startsWith('Між') ? 0.5 : 0)
  events.sort((a, b) => rank(a.period) - rank(b.period))
  const trail =
    (people.length
      ? '<section class="trail"><h2>' +
        esc(faction[1]) +
        ' · персонажі та групи</h2>' +
        people.map(anchor).join('') +
        '</section>'
      : '') + eventTrail(events, faction?.[0])
  const aside = e
    ? related
        .filter((o) => !events.includes(o) && !people.includes(o))
        .map(anchor)
        .join('')
    : '<a href="/rules">Правила</a><a href="/factions">Фракції</a><a href="/map">Мапа</a><a href="/timeline">Хроніка</a>'
  return { trail, aside }
}
function articleData({ e, rows, live, esc }) {
  const name = e?.title || 'Про гру «Закритий сектор»'
  const cat = e ? categoriesPublic[e.cat] || e.period : 'Про гру'
  const parent = articleParent(e)
  const links = (o) => [...(o.links || []), ...(o.inline || []).map((a) => a[0])]
  const related = e ? rows.filter((o) => o !== e && (links(e).includes(o.id) || links(o).includes(e.id))) : []
  const img = e?.photo || e?.img
  const body = e
    ? renderBody(e, (id) => (live[id] ? Object.assign(element('a'), { href: route(live[id]) }) : null), {
        createElement: element
      }).join('') +
      (e.properties ? '<p>' + esc(e.properties) + '</p>' : '') +
      (e.dress || e.extra?.includes('class="looks"')
        ? '<h2 id="dress">Дрескод</h2>' + (e.dress ? '<p>' + esc(e.dress) + '</p>' : '')
        : '') +
      (e.extra || '') +
      (e.audio || [])
        .map(
          (a) =>
            '<p class="fallback">' +
            esc(a.title) +
            '</p><audio controls preload="none" src="' +
            esc(a.src) +
            '"></audio>'
        )
        .join('') +
      (e.source ? '<small>' + esc(e.source) + '</small>' : '')
    : aboutBody()
  return { name, cat, parent, related, img, body }
}
function renderArticle({ e, rows, live, esc, anchor, page, reply, path }) {
  const { name, cat, parent, related, img, body } = articleData({ e, rows, live, esc })

  const { trail, aside } = articleLinks({ e, rows, related, esc, anchor })

  function articlePage(page) {
    const markup =
      '<article><div class="kicker">' +
      esc(e?.groups?.join(' · ') || cat) +
      '</div><h1>' +
      esc(name) +
      '</h1>' +
      (img
        ? '<img style="max-width:100%;max-height:420px' +
          (e.artifact ? ';width:min(100%,588px);aspect-ratio:7/5;object-fit:contain' : '') +
          '" src="' +
          esc(img) +
          '" alt="' +
          esc(name) +
          '">'
        : '') +
      body +
      trail +
      (e?.artifact ? '<p><a href="/artifacts#' + esc(e.id) + '">Відкрити в каталозі</a></p>' : '') +
      '</article><aside>' +
      (aside ? '<p class="kicker">Пов’язані матеріали</p>' + aside : '') +
      '</aside>'
    page = page
      .replace(/<article>[\s\S]*?<\/aside>/, () => markup)
      .replace('encyclopedia.html?cat=people">Персонажі', () => esc(parent) + '">' + esc(cat))
      .replace('<script src="/content.js"></script>', '')
    return page
  }
  page = articlePage(page)

  const data = e
    ? {
        '@type': 'Article',
        headline: name,
        articleBody: e.body,
        articleSection: cat,
        about: [e.title, ...(e.groups || [])].map((name) => ({ '@type': 'Thing', name })),
        mentions: related.map((o) => ({ '@type': 'Thing', name: o.title, url: rootURL + route(o) }))
      }
    : {
        '@type': 'FAQPage',
        mainEntity: faq.map(([name, text]) => ({
          '@type': 'Question',
          name,
          acceptedAnswer: { '@type': 'Answer', text }
        }))
      }
  if (!e)
    page = page
      .replace(/<div class="tools">[\s\S]*?<\/form><\/div>/, '')
      .replace(/<article><div class="kicker">[^<]+<\/div>/, '<article>')
  if (e?.audio?.length)
    page = page.replace(
      '</body>',
      () =>
        '<script src="/recordings.js"></script><script>recordings({audio:' +
        JSON.stringify(e.audio).replaceAll('<', '\\u003c') +
        '},Array.from(document.querySelectorAll("article>p:not(.fallback),article>blockquote,article>h2,article>h3")));document.querySelectorAll("article>audio").forEach(a=>{a.previousElementSibling.remove();a.remove()})</script></body>'
    )
  return reply(metadata(page, path, name, e?.body || intro[0], data, img))
}
function renderCollection({ path, page, live, esc, periods, rows, anchor, reply }) {
  if (path === '/')
    page = page.replace(
      /<article id="pick(\d+)"([^>]*)><img alt=""><div><h3><\/h3><p><\/p>/g,
      (match, id, attrs) => {
        const item = live[id]
        return item && item.period === 'Гра 4' && item.kind !== 'minor'
          ? '<article id="pick' +
              id +
              '"' +
              attrs +
              '><img alt="" src="' +
              esc(item.photo || item.img) +
              '"><div><h3>' +
              esc(item.title) +
              '</h3><p>' +
              esc(item.body.split('\n')[0].slice(0, 180)) +
              '</p>'
          : match
      }
    )
  if (path === '/timeline')
    page = page.replace(
      '<main></main>',
      () =>
        '<main><div id="chronicle-index">' +
        periods
          .filter((p) => rows.some((o) => o.period === p.id))
          .map(
            (p) =>
              '<h2>' +
              esc(p.label) +
              '</h2>' +
              rows
                .filter((o) => o.period === p.id)
                .map((o) => '<p>' + anchor(o) + '</p>')
                .join('')
          )
          .join('') +
        '</div></main>'
    )
  if (path === '/encyclopedia')
    page = page.replace(
      /<div id="results">[\s\S]*?<\/div><hr>/,
      () =>
        '<div id="results">' +
        Object.entries(categoriesPublic)
          .map(
            ([key, title]) =>
              '<h2>' +
              title +
              '</h2><div class="shelf">' +
              rows
                .filter((o) => o.cat === key && !o.artifact)
                .map(anchor)
                .join('') +
              '</div>'
          )
          .join('') +
        '</div><hr>'
    )
  if (path === '/' || path === '/artifacts') {
    const catalog = rows.filter((o) => o.artifact)
    const cards = catalog
      .map((o, i) => {
        const src = esc(o.photo || o.img || '/assets/anomaly.webp')
        const loading = path === '/artifacts' && i < 4 ? 'eager' : 'lazy'
        return (
          '<li><a href="' +
          esc(route(o)) +
          '"><img width="490" height="350" loading="' +
          loading +
          '" decoding="async" src="' +
          src +
          '" alt=""><span>' +
          esc(o.title) +
          '</span></a></li>'
        )
      })
      .join('')
    page = page
      .replace('id="artifact-grid"></ul>', () => 'id="artifact-grid">' + cards + '</ul>')
      .replace(
        'id="artifact-count" role="status"></span>',
        () =>
          'id="artifact-count" role="status">' +
          (catalog.length ? catalog.length + ' з ' + catalog.length : 'Збігів немає') +
          '</span>'
      )
  }
  return reply(page)
}
async function discover(request, env, ctx) {
  const url = new URL(request.url),
    path = url.pathname.replace(/\/$/, '').replace(/\.html$/, '') || '/'
  const esc = escapeText
  const reply = (s, type = 'text/html', status = 200) =>
    new Response(request.method === 'HEAD' ? null : s, {
      status,
      headers: {
        'Content-Type': type + '; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff'
      }
    })
  if (path === '/robots.txt')
    return reply(
      'User-agent: *\nAllow: /\nDisallow: /organizer\nDisallow: /api/\nAllow: /api/content\nSitemap: ' +
        rootURL +
        '/sitemap.xml\n',
      'text/plain'
    )
  if (path === '/index') {
    url.pathname = '/'
    return Response.redirect(url.href, 301)
  }
  const base = Object.hasOwn(templates, path) && templates[path]
  if (!base && path != '/sitemap.xml' && !/^\/(entry-|artifact-|event-)/.test(path)) return
  const { live, periods } = (await load(env.BUCKET)).state
  const rows = Object.values(live).sort((a, b) => (a.order ?? 999) - (b.order ?? 999))
  if (path === '/sitemap.xml')
    return reply(
      '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
        [...Object.keys(templates).filter((p) => p != '/article'), ...rows.map(route)]
          .map((p) => '<url><loc>' + esc(rootURL + p) + '</loc></url>')
          .join('') +
        '</urlset>',
      'application/xml'
    )
  const e =
    path === '/article'
      ? rows.find((o) => o.id === url.searchParams.get('id'))
      : rows.find((o) => route(o) === path)
  if (!e && (!base || path === '/article')) return reply('Матеріал не знайдено', 'text/plain', 404)
  if ((e ? route(e) : path) !== url.pathname) {
    url.pathname = e ? route(e) : path
    if (path === '/article') url.searchParams.delete('id')
    return Response.redirect(url.href, 301)
  }
  await recordAgent(request, env, ctx)
  const anchor = (o) => '<a href="' + esc(route(o)) + '">' + esc(o.title) + '</a>'
  let page = base || templates['/article']
  if (path === '/about' || e) {
    return renderArticle({ e, rows, live, esc, anchor, page, reply, path })
  }

  return renderCollection({ path, page, live, esc, periods, rows, anchor, reply })
}
