window.book = []
window.marsContent = (async () => {
  const r = await fetch('/api/content', { cache: 'no-store', signal: AbortSignal.timeout(15000) })
  if (!r.ok) throw Error('Content unavailable')
  const { live, periods } = await r.json()
  const slug = location.pathname.split('/').pop() || 'index',
    page = slug.endsWith('.html') ? slug : slug + '.html'
  const $ = (s) => document.querySelector(s)
  const node = (tag, txt, cls) => {
    let n = document.createElement(tag)
    if (txt) n.textContent = txt
    if (cls) n.className = cls
    return n
  }
  const url = (id) =>
    id.startsWith('artifact-')
      ? 'artifacts.html#' + id
      : id.startsWith('new-')
        ? 'article.html?id=' + encodeURIComponent(id)
        : id
  const link = (id) => {
    const a = node('a', live[id].title)
    a.href = url(id)
    return a
  }
  const all = Object.values(live)
  const paragraphs = (e) => [
    ...renderBody(e, (k) => (live[k] ? link(k) : null)),
    ...(e.properties ? [node('p', e.properties)] : [])
  ]
  for (const e of all
    .filter((e) => e.cat && (!e.artifact || e.id.startsWith('new-')))
    .sort((a, b) => (a.order ?? 999) - (b.order ?? 999)))
    book.push([
      url(e.id),
      e.title,
      e.cat,
      e.group || '',
      [e.body, e.properties, e.dress].filter(Boolean).join(' '),
      e.aliases || ''
    ])
  if (page === 'article.html' || page.startsWith('entry-')) {
    function renderArticle() {
      const id = page === 'article.html' ? new URLSearchParams(location.search).get('id') : page
      const e = Object.hasOwn(live, id) && live[id],
        article = $('.reading article')
      if (!article) return { live, periods }
      const title = article.querySelector('h1')
      if (!e?.cat) {
        title.textContent = 'Статтю не знайдено'
        return { live, periods }
      }
      document.title = e.title + ' · М.А.Р.С.'
      title.textContent = e.title
      const name = {
        people: 'Персонажі',
        groups: 'Угруповання',
        relics: 'Артефакти',
        places: 'Локації',
        science: 'Наука',
        sector: 'Сектор',
        mutants: 'Мутанти',
        events: 'Події'
      }[e.cat]
      article.querySelector('.kicker').textContent = name
      const crumb = $('.tools a[href*="cat="]')
      if (crumb) {
        crumb.href = 'encyclopedia.html?cat=' + e.cat
        crumb.textContent = name
      }
      const parts = paragraphs(e)
      if (e.photo) {
        const img = node('img')
        img.src = e.photo
        img.alt = e.title
        img.style.cssText = 'max-width:100%;max-height:420px;display:block;margin:20px 0'
        article.append(img)
      }
      article.append(...parts)
      recordings(e, parts)
      if (e.dress !== undefined) {
        const h = node('h2', 'Дрескод')
        h.id = 'dress'
        article.append(h, node('p', e.dress))
      }
      if (e.extra) article.insertAdjacentHTML('beforeend', e.extra)
      const related = new Set([
        ...(e.links || []),
        ...all.filter((o) => o.cat && o.links?.includes(id)).map((o) => o.id)
      ])
      for (const k of related) if (live[k]) $('.reading aside').append(link(k))
      if (location.hash === '#dress') $('#dress')?.scrollIntoView()
    }
    const missing = renderArticle()
    if (missing) return missing
  }
  if (page === 'index.html') {
    function renderHighlights() {
      for (const t of document.querySelectorAll('.track button[data-id]')) {
        const e = live[t.dataset.id],
          pick = document.getElementById('pick' + t.dataset.id)
        if (!e || e.kind === 'minor' || e.period !== 'Гра 4') {
          pick?.remove()
          t.remove()
          continue
        }
        t.querySelector('strong').textContent = pick.querySelector('h3').textContent = e.title
        const p = e.body.split('\n')[0]
        pick.querySelector('p').textContent = p.slice(0, 180) + (p.length > 180 ? '…' : '')
        pick.querySelector('img').src = e.photo || e.img
      }
      const first = $('.track button[aria-pressed=true]') || $('.track button')
      if (first) first.click()
      else $('.spread')?.remove()
    }
    renderHighlights()
  }
  if (page === 'timeline.html')
    renderChronicle(
      all.filter((e) => !e.cat),
      periods,
      node,
      link,
      paragraphs
    )
  for (const a of document.querySelectorAll('a[href*="entry-"]')) {
    const id = a.pathname
      .split('/')
      .pop()
      .replace(/(\.html)?$/, '.html')
    if (!live[id]) {
      if (a.classList.contains('tile')) a.remove()
      else a.replaceWith(...a.childNodes)
    }
  }
  return { live, periods }
})().catch((err) => {
  console.error(err)
  const p = document.createElement('p')
  p.textContent = 'Не вдалося завантажити матеріали. Оновіть сторінку.'
  document.querySelector('main')?.prepend(p)
  return { live: {}, periods: [] }
})
