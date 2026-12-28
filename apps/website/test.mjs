import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { resolve, extname } from 'node:path'
const worker = (await import('./dist/server/index.js')).default
const files = new Map()
const env = {
  MARS_EDITOR_EMAIL: 'editor@example.test',
  BUCKET: {
    async get(k, opt) {
      const f = files.get(k),
        r = opt?.range
      return r ? { body: f.body.slice(r.offset, r.offset + r.length) } : f
    },
    async head(k) {
      return files.get(k)
    },
    async put(k, body, opts) {
      const prev = files.get(k)
      if (opts && (opts.onlyIf.etagDoesNotMatch === '*' ? !!prev : opts.onlyIf.etagMatches !== prev?.etag))
        return null
      const o = { size: body.length, etag: crypto.randomUUID(), body, json: async () => JSON.parse(body) }
      files.set(k, o)
      return o
    }
  }
}
const auth = { 'oai-authenticated-user-id': '1', 'oai-authenticated-user-email': env.MARS_EDITOR_EMAIL }
const call = (path, msg, who = auth, origin = 'https://example.test') =>
  worker.fetch(
    new Request('https://example.test' + path, {
      headers: { ...who, origin, 'x-mars': 'editor' },
      ...(msg ? { method: 'POST', body: JSON.stringify(msg) } : {})
    }),
    env
  )
const item = { id: 'new-1234567890123', cat: 'people', title: 'Test', body: 'private' }
const req = { action: 'save', rev: 1, item }
assert.equal((await call('/api/editor', null, {})).status, 403)
env.MARS_SECOND_EDITOR_EMAIL = 'second@example.test'
const second = { 'oai-authenticated-user-id': '2', 'oai-authenticated-user-email': 'Second@example.test' }
assert.equal((await call('/api/editor', null, second)).status, 200)
assert.equal(
  (await call('/api/editor', null, { 'oai-authenticated-user-email': 'second@example.test' })).status,
  403
)
assert.equal((await call('/api/editor', req, {})).status, 403)
assert.equal(
  (await call('/api/editor', req, { ...auth, 'oai-authenticated-user-email': 'other@example.test' })).status,
  403
)
assert.equal((await call('/api/editor', req, auth, 'https://wrong.test')).status, 403)
assert.equal((await call('/api/editor', req)).status, 200)
assert.equal((await call('/api/editor', req)).status, 409)
assert.equal((await call('/api/content', null, {}).then((r) => r.text())).includes('private'), false)
assert.equal((await call('/api/editor', { ...req, action: 'publish', rev: 2 })).status, 200)
assert.equal((await call('/api/content', null, {}).then((r) => r.json())).live[item.id].body, 'private')
function checkFonts(html) {
  const css = readFileSync('dist/client/typography.css', 'utf8')
  assert(html.includes(css))
  assert.equal(css.match(/font-display: block/g)?.length, 8)
  const links = [
    ...html.matchAll(/<link rel="preload" as="font" href="([^"]+)" type="font\/woff2" crossorigin>/g)
  ]
  assert.equal(new Set(links.map((m) => m[1])).size, 4)
  for (const m of links) assert(css.includes(m[1]) && m[1].endsWith('-wght-normal.woff2'))
}
const publishedHome = await (await call('/')).text()
{
  const typography = readFileSync('dist/client/typography.css', 'utf8')
  for (const family of ['Oswald', 'IBM Plex Sans', 'IBM Plex Mono']) {
    const faces = [...typography.matchAll(/@font-face\s*\{([^}]+)\}/g)]
      .map((m) => m[1])
      .filter((css) => css.includes(family))
    assert(
      faces.some((css) => css.includes('U+0400-045F') && css.includes('U+0490-0491')),
      family + ' Ukrainian alphabet'
    )
    assert(
      faces.some((css) => css.includes('U+0000-00FF')),
      family + ' Latin alphabet'
    )
  }
  for (const [, url] of typography.matchAll(/url\(["']?([^"')]+)["']?\)/g)) {
    assert.match(url, /^\/fonts\/[a-z0-9-]+\.woff2$/)
    assert.equal(readFileSync('dist/client' + url).toString('ascii', 0, 4), 'wOF2', url)
  }
  // Check both sign-in and editor responses under their inline-only style policy.
  for (const who of [{}, auth]) {
    const page = await call('/organizer', null, who)
    assert.equal(page.status, 200)
    checkFonts(await page.text())
  }
}
assert.doesNotMatch(publishedHome, /data-release=|Оновлення сайту|Попередні оновлення/)
assert(!publishedHome.includes('editor@example.test'))
{
  const getState = () => call('/api/editor').then((r) => r.json())
  let s = await getState()
  assert.equal(s.credits['30'].origin, 'agent')
  const credit = () => s.credits[item.id]
  assert.equal(credit().author.email, env.MARS_EDITOR_EMAIL)
  assert(credit().published.at)
  const publishTime = credit().published.at
  async function change(action, who, itemData = item, via) {
    const res = await call(
      '/api/editor',
      { action, id: item.id, item: itemData, via, rev: s.rev, author: 'fake' },
      who
    )
    assert.equal(res.status, 200)
    s = await res.json()
  }
  const draft = { ...item, title: 'Second edit', author: 'fake', publishedAt: 'fake' }
  await change('save', second, draft)
  assert.equal(credit().draft.actor.email, env.MARS_SECOND_EDITOR_EMAIL)
  assert.equal(credit().published.at, publishTime)
  const draftStamp = credit().draft
  await change('publish', auth, draft)
  assert.deepEqual(credit().live, draftStamp)
  assert.equal(credit().author.email, env.MARS_EDITOR_EMAIL)
  assert.equal(credit().published.actor.email, env.MARS_EDITOR_EMAIL)
  assert.equal(credit().firstPublished.at, publishTime)
  await change('save', auth, item, 'agent')
  assert.equal(credit().draft.actor.kind, 'agent')
  assert.equal(credit().draft.actor.email, env.MARS_EDITOR_EMAIL)
  await change('discard', auth)
  assert.deepEqual(credit().live, draftStamp)
  assert(!credit().draft)
  await change('unpublish', second)
  assert.deepEqual(credit().draft, draftStamp)
  await change('publish', second, draft)
  assert.deepEqual(credit().live, draftStamp)
  for (const path of ['/api/content', '/entry-new-1234567890123', '/sitemap.xml']) {
    const response = await call(path, null, {})
    assert.equal(response.status, 200)
    assert.doesNotMatch(await response.text(), /example\.test|credits|fake/)
  }
  await change('delete', auth)
  assert(!credit())
  await change('save', second, item, 'agent')
  assert.equal(credit().author.kind, 'agent')
  assert(!credit().published)
  const period = { id: 'Гра 8', label: 'Гра 8' }
  await change('period', auth, period)
  assert(!s.credits[period.id].published)
  const event = {
    id: 'new-1234567890124',
    period: period.id,
    kind: 'major',
    groups: ['Привиди'],
    body: 'Test',
    title: 'Test'
  }
  await change('publish', second, event)
  assert.equal(s.credits[period.id].published.actor.email, env.MARS_SECOND_EDITOR_EMAIL)
  assert.equal(s.credits[period.id].author.email, env.MARS_EDITOR_EMAIL)
  console.log('Private authorship, agent credit, draft edits and publication history passed')
}
console.log('Access, isolation, stale writes and publication passed')
files.clear()

const wav = new Uint8Array(48044)
;[0x46464952, 48036, 0x45564157, 0x20746d66, 16, 65537, 24000, 48000, 1048578, 0x61746164, 48000].forEach(
  (x, i) => new DataView(wav.buffer).setUint32(i * 4, x, true)
)
const upload = (body, who = auth) =>
  worker.fetch(
    new Request('https://example.test/api/audio', {
      method: 'POST',
      headers: { ...who, origin: 'https://example.test', 'x-mars': 'editor' },
      body
    }),
    env
  )
assert.equal((await upload(wav, {})).status, 403)
assert.equal((await upload(wav.slice(0, 200))).status, 400)
const { src } = await (await upload(wav)).json()
const audio = [{ title: 'Test audio', src, seconds: 1, peaks: Array(104).fill(10) }]
const recording = { ...item, audio }
assert.equal((await call('/api/editor', { ...req, item: recording })).status, 200)
assert.equal((await call(src, null, {})).status, 404)
assert.equal((await call(src)).status, 200)
assert.equal((await call('/api/editor', { action: 'publish', rev: 2, item: recording })).status, 200)
const partial = await call(src, null, { range: 'bytes=10-109' })
assert.equal(partial.status, 206)
assert.equal((await partial.arrayBuffer()).byteLength, 100)
assert.equal(
  (await call('/api/editor', { action: 'publish', rev: 3, item: { ...item, audio: [] } })).status,
  200
)
assert.equal((await call(src, null, {})).status, 404)
files.clear()
console.log('Audio upload, drafts, byte ranges and removal passed')
const plan = Object.assign(
  {},
  ...[1, 2].map((v) => JSON.parse(readFileSync('reading-v' + v + '.json', 'utf8')))
)
const snapshot = JSON.parse(readFileSync('migration-v2.json', 'utf8'))
assert.equal(Object.keys(snapshot.live).length, 115)
const old = {
  rev: 12,
  periods: [{ id: 'Гра 5', label: 'Гра 5' }],
  drafts: { 38: { ...snapshot.live['38'], title: 'Unpublished draft' } },
  live: { 38: { ...snapshot.live['38'], title: 'Published revision' }, [item.id]: item }
}
await env.BUCKET.put('organizer/state-v1.json', JSON.stringify(old))
const editor = () => call('/api/editor').then((r) => r.json())
const publicData = () => call('/api/content', null, {}).then((r) => r.json())
let state = await editor()
assert.equal(state.rev, 13)
assert.equal(state.periods.length, 8)
assert.equal(state.live['38'].title, 'Published revision')
assert.equal(state.live[item.id].title, item.title)
assert.equal(state.drafts['38'].title, 'Unpublished draft')
assert(!JSON.stringify(await publicData()).includes('Unpublished draft'))
function checkPreviousLines(previous, ghost, actual) {
  for (const [i, line] of previous.entries())
    if (!(ghost ? [4, 6, 7] : [6]).includes(i)) assert(actual.body.includes(line))
}
for (const [id, row] of Object.entries(snapshot.live)) {
  if (id === '38') continue
  const actual = state.live[id]
  if (actual.format) {
    assert.deepEqual({ ...actual, format: undefined, body: row.body }, { ...row, format: undefined })
    const normalized = (t) => t.replace(/[\s.:]/g, '')
    let text = actual.body
    if (['entry-ghost.html', 'entry-chemist.html'].includes(id)) {
      const previous = plan[id][1].map((c) => (typeof c === 'string' ? c : row.body.slice(...c)))
      const ghost = id.includes('ghost')
      assert(actual.body.includes(ghost ? 'беруть її джерело під контроль' : 'Чому ми продовжуємо досліди'))
      checkPreviousLines(previous, ghost, actual)
      assert.deepEqual(
        actual.body.split('\n').map((l) => l.length),
        actual.format.map(([, runs]) => runs.reduce((n, [len]) => n + len, 0))
      )
      text = previous.join('\n')
    }
    for (const cut of plan[id][1]) if (typeof cut === 'string') text = text.replace(cut + '\n', '')
    assert.equal(
      normalized(text),
      normalized(
        id === '30' ? row.body.replace('Головне управління МСОП наказало', 'МСОП надав наказ') : row.body
      )
    )
  } else assert.deepEqual(actual, row)
  for (const key of row.links || []) assert(state.live[key], key)
}
async function act(action, id, item) {
  const result = await call('/api/editor', { rev: state.rev, action, id, item })
  assert.equal(result.status, 200, action + ' ' + id)
  state = await result.json()
}
const aboutHtml = await (await call('/about')).text()
const questions = JSON.parse(aboutHtml.split('application/ld+json">')[1].split('</script>')[0]).mainEntity
assert.equal(questions.length, 14)
assert(aboutHtml.includes('aria-current="page">Про гру</a>'))
assert(questions.some((q) => q.acceptedAnswer.text.includes('сталкерстрайк')))
for (const q of questions)
  assert(aboutHtml.split('<article>')[1].includes(q.name + '</h3><p>' + q.acceptedAnswer.text))
const railsFor = new Function(readFileSync('chronicle.js', 'utf8') + ';return chronicleRails')()
const fourth = (id) => railsFor(state.live[id], state.live[id].rails).filter((s) => s.startsWith('--x:3;'))
assert.deepEqual(fourth('8'), [])
assert.deepEqual(fourth('10'), ['--x:3;--c:#bd895e;top:30px;bottom:0'])
assert.deepEqual(fourth('11'), ['--x:3;--c:#bd895e;top:0;bottom:0'])
assert.equal(fourth('16').length, 2)
assert(fourth('16')[1].includes('#b6d79b;top:30px'))
const previewHome = await (await call('/')).text()
assert(previewHome.includes('href="#first-game">Як проходить гра'))
assert(previewHome.includes('Сюжетний страйкбол під Києвом'))
assert(previewHome.includes('<nav aria-label="Розділи сайту"><a href="/about">Про гру</a>'))
assert.match(previewHome, /<meta name="description" content="[^"]*S\.T\.A\.L\.K\.E\.R\./)
assert.match(previewHome, /Сектор став частиною Зони[^<]+<\/p>\s*<h3>Кого викличете/)
assert(previewHome.includes('Вперше в Секторі?'))
assert.equal(previewHome.match(/data-story="[^"]+"/g)?.length, 4)
for (const [, path] of previewHome.matchAll(/href="([^"]+)#dress" data-base/g)) {
  const article = await (await call(path)).text()
  assert(article.includes('id="dress"'), path)
}
assert(!previewHome.includes('Знайомство із Сектором'))
assert(previewHome.includes('в анонсі конкретної гри'))
const ghosts = await (await call('/entry-ghost')).text()
assert(ghosts.includes('У хроніці') && ghosts.includes('/event-10') && ghosts.includes('/entry-nepal'))
assert.equal(ghosts.match(/<h3>Гра 2<\/h3>/g)?.length, 1)
assert(ghosts.includes('episode side-story') && ghosts.includes('class="journey" style="--ink:#70b8ff"'))
assert(!ghosts.includes('/event-16"'))
for (const path of ['/', '/artifacts']) {
  const html = await (await call(path)).text()
  const grid = html.split('id="artifact-grid">')[1].split('</ul>')[0]
  assert(grid.includes('<a href="/artifact-11"><img width="490" height="350"'))
  assert(grid.includes('src="/assets/artifact-12.webp"'))
  assert.equal(grid.match(/loading="eager"/g)?.length || 0, path === '/' ? 0 : 4)
}
const timelineHtml = await (await call('/timeline')).text()
assert(timelineHtml.indexOf("classList.add('loading-chronicle')") > 0)
assert(timelineHtml.indexOf('loading-chronicle') < timelineHtml.indexOf('id="chronicle-index"'))
assert(timelineHtml.includes('finally(window.finishChronicleLoad)'))
assert(timelineHtml.includes('Вигляд хроніки'))
assert(timelineHtml.includes('Стрічка') && timelineHtml.includes('Перейти до періоду'))
new Function(timelineHtml.split('<script>').at(-1).split('</script>')[0])
assert(timelineHtml.includes('header,.modes,#dock'))
for (const [css] of timelineHtml.matchAll(/<style>[\s\S]*?<\/style>/g)) {
  assert.doesNotMatch(css, /(?:^|[{},])\s*(?:strong|em|b|h2)\s*[,{]/)
}
const sitemap = async () => await (await call('/sitemap.xml')).text()
const urls = [...(await sitemap()).matchAll(/<loc>https:\/\/mars\.kyiv\.ua([^<]+)<\/loc>/g)].map((m) => m[1])
assert.equal(urls.length, Object.keys(state.live).length + 9)
for (const path of urls) {
  const r = await call(path)
  assert.equal(r.status, 200, path)
  const html = await r.text()
  checkFonts(html)
  if (html.includes('class="brand-mark"'))
    assert(
      html.includes('<span class="brand-mark">' + readFileSync('compass.svg', 'utf8').trim() + '</span>'),
      path
    )
  assert(html.includes('rel="canonical" href="https://mars.kyiv.ua' + path + '"'), path)
  JSON.parse(html.split('application/ld+json">')[1].split('</script>')[0])
}
assert.equal((await call('/index.html')).status, 301)
assert((await (await call('/entry-nepal')).text()).includes('Непал'))
for (const id of ['38', 'note12', 'entry-khors.html', 'artifact-11', item.id]) {
  const original = state.drafts[id] || state.live[id]
  await act('unpublish', id)
  const path = original.artifact
    ? '/' + id
    : original.cat
      ? '/' + (id.startsWith('new-') ? 'entry-' : '') + id.replace('.html', '')
      : '/event-' + id
  assert.equal((await call(path)).status, 404)
  assert(!(await sitemap()).includes(path + '</loc>'))
  assert.deepEqual(state.drafts[id], original)
  assert(!(await publicData()).live[id])
  assert.equal((await call('/api/editor', { action: 'delete', id, rev: state.rev }, {})).status, 403)
  await act('publish', id, original)
  assert.equal((await call(path)).status, 200)
  assert((await sitemap()).includes(path + '</loc>'))
  assert.equal((await publicData()).live[id].title, original.title)
  await act('delete', id)
  assert(!(await editor()).drafts[id])
  assert(!(await publicData()).live[id])
}
assert.deepEqual(await files.get('organizer/state-v1.json').json(), old)
files.clear()
state = await editor()
for (const e of Object.values(state.live)) await act('publish', e.id, e)
for (const id of ['entry-nepal.html', '38', 'artifact-11']) {
  const original = state.live[id]
  const row = {
    ...original,
    body: 'Назва\nРозділ\nТекст\nЦитата',
    format: [
      ['h2', [[5, 0]]],
      ['h3', [[6, 1]]],
      [
        'p',
        [
          [2, 3],
          [3, 0]
        ]
      ],
      ['blockquote', [[6, 2]]]
    ]
  }
  for (const bad of [
    ['script', [[5, 0]]],
    ['p', [[4, 0]]],
    ['p', [[5, 4]]]
  ]) {
    const item = { ...row, format: [bad, ...row.format.slice(1)] }
    assert.equal((await call('/api/editor', { rev: state.rev, action: 'save', item })).status, 400)
  }
  await act('save', id, row)
  assert.equal((await publicData()).live[id].body, original.body)
  await act('publish', id, state.drafts[id])
  assert.deepEqual((await publicData()).live[id].format, row.format)
  await act('publish', id, original)
}
const oldState = {
  ...snapshot,
  schema: 2,
  rev: 70,
  offline: {},
  drafts: { 'entry-nepal.html': { ...snapshot.live['entry-nepal.html'], body: 'Pending edit' } }
}
oldState.live['entry-sever.html'].body = 'Concurrent edit'
await env.BUCKET.put('organizer/state-v2.json', JSON.stringify(oldState))
const updated = await editor()
assert.equal(updated.rev, 71)
assert(updated.live['30'].body.includes('МСОП надав наказ Привидам знайти й знищити джерело викидів.'))
assert.equal(updated.live['30'].format[2][1][0][0], 4)
assert(!readFileSync('chronicle.js', 'utf8').includes('↗'))
assert.deepEqual(updated.drafts, oldState.drafts)
assert.equal(updated.live['entry-sever.html'].body, 'Concurrent edit')
assert(updated.live['entry-nepal.html'].format.some(([tag]) => tag === 'blockquote'))
assert.deepEqual(await editor(), updated)
const first = { ...updated, readingVersion: 1, live: { ...updated.live, 28: snapshot.live['28'] } }
first.drafts['28'] = { ...snapshot.live['28'], title: 'Manual draft' }
const manual = { actor: { kind: 'organizer', email: env.MARS_EDITOR_EMAIL }, at: new Date().toISOString() }
first.credits['28'].draft = manual
await env.BUCKET.put('organizer/state-v2.json', JSON.stringify(first))
const secondPass = await editor()
assert.deepEqual(secondPass.live['entry-nepal.html'], first.live['entry-nepal.html'])
assert(secondPass.live['28'].format.some(([tag]) => tag === 'h3'))
assert.deepEqual(secondPass.drafts, first.drafts)
assert.deepEqual(secondPass.credits['28'].draft, manual)
assert.equal(secondPass.credits['28'].live.actor.kind, 'agent')
assert.deepEqual(await editor(), secondPass)
assert.deepEqual(await files.get('organizer/backups/before-reading-70.json').json(), oldState)
console.log('Formatted drafts, public rendering data and validation passed')
console.log('Migration, preservation, validation of all original rows and lifecycle passed')
files.clear()
{
  const realNow = Date.now
  Date.now = () => Date.parse('2026-12-15T12:00:00Z')
  const visitor = {
    browser: crypto.randomUUID(),
    session: crypto.randomUUID(),
    type: 'page',
    key: 'index',
    source: 'telegram',
    device: 'mobile'
  }
  const sendVisit = (patch = {}, who = {}) =>
    worker.fetch(
      new Request('https://example.test/api/visit', {
        method: 'POST',
        headers: { origin: 'https://example.test', 'x-mars': 'metrics', ...who },
        body: JSON.stringify({ ...visitor, ...patch })
      }),
      env
    )
  const report = () => call('/api/stats?range=week').then((r) => r.json())
  assert.equal((await call('/api/stats', null, {})).status, 403)
  assert.equal((await sendVisit({}, auth)).status, 204)
  assert.equal((await sendVisit({}, { 'user-agent': 'crawler' })).status, 204)
  assert.equal((await sendVisit({ key: '?s=secret' })).status, 400)
  assert.equal((await sendVisit({}, { origin: 'https://other.test' })).status, 403)
  assert.equal((await report()).visitors, 0)
  await sendVisit()
  await sendVisit({ key: 'timeline' })
  await sendVisit({ type: 'event', key: 'note12' })
  await sendVisit({ type: 'audio', key: '/media/audio/' + crypto.randomUUID() })
  await sendVisit({ session: crypto.randomUUID() })
  await sendVisit({ browser: crypto.randomUUID(), session: crypto.randomUUID(), device: 'desktop' })
  const d = await report()
  assert.deepEqual(
    [
      d.days.length,
      d.visitors,
      d.sessions,
      d.views,
      d.event.note12,
      d.sources.telegram,
      d.devices.mobile,
      Object.values(d.audio)[0]
    ],
    [7, 2, 3, 4, 1, 2, 1, 1]
  )
  assert(!JSON.stringify(d).includes(visitor.browser))
  await call('/entry-nepal', null, { 'user-agent': 'OAI-SearchBot' })
  assert.equal((await report()).agents['OAI-SearchBot'], 1)
  assert.deepEqual(d.referrals, { gemini: 0, copilot: 0, perplexity: 0, chatgpt: 0, claude: 0 })
  await sendVisit({ source: 'chatgpt', referral: 'chatgpt' })
  await sendVisit({ source: 'chatgpt' })
  await sendVisit({ source: 'chatgpt', referral: 'claude' })
  await sendVisit({ source: 'claude', referral: 'claude' }, auth)
  assert.equal((await sendVisit({ referral: 'unknown' })).status, 400)
  assert.deepEqual((await report()).referrals, {
    gemini: 0,
    copilot: 0,
    perplexity: 0,
    chatgpt: 1,
    claude: 1
  })
  assert.deepEqual([d.newVisitors, d.returningVisitors, d.returnRate, d.sessionsPerVisitor], [2, 0, 0, 1.5])
  assert(d.retention.every((w) => !w.eligible))
  const selected = async (range) => {
    for (let n = 0; n < 5; n++) {
      const r = await call('/api/stats?range=' + range)
      if (r.status === 200) return r.json()
      assert.equal(r.status, 202)
    }
    throw Error('history did not finish')
  }
  const later = async (day, patch = {}) => {
    Date.now = () => Date.parse(day + 'T12:00:00Z')
    assert.equal((await sendVisit({ session: crypto.randomUUID(), ...patch })).status, 204)
  }
  await later('2026-12-16')
  const early = await selected('week')
  assert(early.days.slice(0, 5).every((d) => d.unavailable))
  assert.deepEqual(
    early.days.slice(-2).map((d) => [d.visitors, d.sessions, d.views, d.newVisitors, d.returningVisitors]),
    [
      [2, 3, 7, 2, 0],
      [1, 1, 1, 0, 1]
    ]
  )
  assert.equal((await call('/api/stats?range=2026-12-16_2026-12-15')).status, 400)
  const todayReport = await selected('today')
  assert.deepEqual(
    [todayReport.newVisitors, todayReport.returningVisitors, todayReport.returnRate],
    [0, 1, 1]
  )
  assert.equal(todayReport.retention[0].eligible, 0)
  await later('2026-12-22', { browser: crypto.randomUUID() })
  await later('2026-12-22')
  const weekReport = await selected('week')
  assert.deepEqual([weekReport.newVisitors, weekReport.returningVisitors, weekReport.returnRate], [1, 1, 0.5])
  assert.deepEqual(weekReport.retention[0], { days: 1, eligible: 2, returned: 1 })
  const monthReport = await selected('month')
  assert.deepEqual([monthReport.newVisitors, monthReport.returningVisitors], [3, 0])
  Date.now = () => Date.parse('2027-01-15T12:00:00Z')
  const mature = await selected('today')
  assert.equal(mature.returnRate, null)
  assert.equal(mature.sessionsPerVisitor, null)
  assert.deepEqual(
    mature.retention.map((x) => [x.eligible, x.returned]),
    [
      [3, 1],
      [3, 1],
      [2, 1]
    ]
  )
  assert(!JSON.stringify(mature).includes('history'))
  const historic = await selected('2026-12-15_2026-12-16')
  assert.deepEqual([historic.visitors, historic.sessions, historic.views], [2, 4, 8])
  const long = await selected('days90')
  assert.equal(long.days.length, 90)
  assert.equal(long.visitors, 3)
  assert.deepEqual(long.days.filter((d) => d.visitors).slice(0, 2), historic.days)
  Date.now = realNow
  console.log('Analytics access, filtering, visitor, session and engagement totals passed')
  files.clear()
}

if (process.argv.includes('--serve')) {
  const port = Number(process.env.MARS_TEST_PORT || 36782)
  const origin = 'http://127.0.0.1:' + port
  for (const alias of (process.env.MARS_PREVIEW_ALIASES || '').split(',').filter(Boolean).map(Number)) {
    createServer((req, res) => {
      res.writeHead(307, { Location: origin + req.url, 'Cache-Control': 'no-store' })
      res.end()
    }).listen(alias, '127.0.0.1')
  }
  createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    try {
      const chunks = []
      for await (const chunk of req) chunks.push(chunk)
      const u = new URL(req.url, origin)
      if (u.pathname === '/phone') {
        res.setHeader('Content-Type', 'text/html;charset=utf-8')
        res.end(
          '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>М.А.Р.С. · Мобільна хроніка</title><style>body{margin:0;display:grid;place-items:center;height:100dvh;background:#080a09}iframe{width:min(390px,100vw);height:min(844px,100dvh);border:0;outline:1px solid #434339}</style><iframe title="Хроніка" src="/timeline?view=feed#game-4"></iframe>'
        )
        return
      }
      if (
        !extname(u.pathname) ||
        (['.html', '.xml', '.txt'].includes(extname(u.pathname)) && !['/games.html'].includes(u.pathname)) ||
        u.pathname.startsWith('/api/') ||
        u.pathname.startsWith('/media/') ||
        u.pathname === '/organizer'
      ) {
        const revision = statSync('dist/server/index.js').mtimeMs
        const current = (await import('./dist/server/index.js?build=' + revision)).default
        const r = await current.fetch(
          new Request(u, {
            method: req.method,
            headers: { ...req.headers, ...(req.headers['x-public'] ? {} : auth) },
            body: chunks.length ? Buffer.concat(chunks) : undefined
          }),
          env
        )
        res.writeHead(r.status, Object.fromEntries(r.headers))
        res.end(Buffer.from(await r.arrayBuffer()))
        return
      }
      const path = resolve('dist/client', '.' + (u.pathname === '/' ? '/index.html' : u.pathname))
      if (!path.startsWith(resolve('dist/client'))) throw Error()
      const data = readFileSync(path)
      res.setHeader(
        'Content-Type',
        {
          '.js': 'text/javascript',
          '.css': 'text/css',
          '.html': 'text/html;charset=utf-8',
          '.webp': 'image/webp',
          '.woff2': 'font/woff2'
        }[extname(path)] || 'application/octet-stream'
      )
      res.end(data)
    } catch {
      res.writeHead(404)
      res.end()
    }
  }).listen(port, '127.0.0.1')
}
