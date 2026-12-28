const adminPage = ADMIN_HTML
const initial = BASE_ROWS
const stateKey = 'organizer/state-v2.json'
// One-time typography update. Ranges refer only to the reviewed revision.
const readingPlans = READING_PLAN
async function applyReading(state) {
  for (const readingPlan of readingPlans.slice(state.readingVersion || 0))
    for (const [id, [expected, cuts, format, priorFormat]] of Object.entries(readingPlan)) {
      const row = state.live[id]
      if (!row || row.artifact || JSON.stringify(row.format) !== JSON.stringify(priorFormat)) continue
      const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(row.body))
      const hash = Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('')
      if (hash !== expected) continue
      const body = cuts.map((c) => (typeof c === 'string' ? c : row.body.slice(...c))).join('\n')
      const revised = { ...row, body, format }
      if (state.credits) recordRevision(state, revised, row, agentActor, true, true)
      state.live[id] = revised
    }
  state.readingVersion = readingPlans.length
}
// Private credits stay separate from public records, including unpublished revisions.
const agentActor = { kind: 'agent' }
const stamp = (actor, at = new Date().toISOString()) => ({ actor, at })
const imported = () => ({ origin: 'agent', author: null })
function equivalent(a, b) {
  if (a === b) return true
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b))
    return false
  const keys = Object.keys(a)
  return (
    keys.length === Object.keys(b).length && keys.every((k) => Object.hasOwn(b, k) && equivalent(a[k], b[k]))
  )
}
async function ensureCredits(state) {
  if (state.credits) return
  const baseline = { live: { ...initial.live } }
  await applyReading(baseline)
  const credits = (state.credits = {})
  for (const id of new Set([
    ...Object.keys(state.live),
    ...Object.keys(state.drafts),
    ...Object.keys(state.offline)
  ])) {
    const published = state.live[id] || state.offline[id]
    const record = (credits[id] = initial.live[id] ? imported() : {})
    if (published && equivalent(published, baseline.live[id])) {
      record.live = stamp(agentActor, null)
      record.published = record.live
    }
    if (state.drafts[id] && equivalent(state.drafts[id], published)) record.draft = record.live
  }
  for (const period of state.periods) {
    const original = initial.periods.find((p) => p.id === period.id)
    credits[period.id] = original ? imported() : {}
  }
}
function recordRevision(state, row, previous, actor, publish, liveOnly = false) {
  const id = row.id
  const record = (state.credits[id] ??= { author: actor, created: true })
  const now = stamp(actor)
  const edit = equivalent(previous, row) ? (state.drafts[id] ? record.draft : record.live) : now
  if (publish) {
    record.live = edit
    record.published = now
    if (record.created && !record.firstPublished) record.firstPublished = now
    if (!liveOnly) delete record.draft
  } else record.draft = edit
}
async function load(bucket) {
  let obj = await bucket.get(stateKey)
  if (!obj) {
    // Keep the v1 object untouched for rollback. Only the first reader may initialize v2.
    const backup = await bucket.get('organizer/state-v1.json')
    const old = backup ? await backup.json() : { rev: 0, live: {}, drafts: {}, periods: [] }
    const live = { ...initial.live },
      drafts = {}
    for (const [id, row] of Object.entries(old.live)) live[id] = { ...live[id], ...row }
    for (const [id, row] of Object.entries(old.drafts)) drafts[id] = { ...initial.live[id], ...row }
    const periods = [...new Map([...initial.periods, ...old.periods].map((p) => [p.id, p])).values()]
    const next = { schema: 2, rev: old.rev + 1, live, drafts, periods, offline: {} }
    await applyReading(next)
    await bucket.put(stateKey, JSON.stringify(next), { onlyIf: { etagDoesNotMatch: '*' } })
    obj = await bucket.get(stateKey)
  }
  const state = await obj.json()
  if (state.schema !== 2) throw Error('Unexpected content schema')
  if ((state.readingVersion || 0) < readingPlans.length) {
    const original = JSON.stringify(state)
    await ensureCredits(state)
    await applyReading(state)
    state.rev++
    await bucket.put('organizer/backups/before-reading-' + (state.rev - 1) + '.json', original, {
      onlyIf: { etagDoesNotMatch: '*' }
    })
    await bucket.put(stateKey, JSON.stringify(state), { onlyIf: { etagMatches: obj.etag } })
    obj = await bucket.get(stateKey)
    return { state: await obj.json(), obj }
  }
  return { state, obj }
}
const headers = {
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY'
}
function json(data, status = 200) {
  return Response.json(data, { status, headers })
}
const error = (message, status = 400) => json({ message }, status)
function html(s, status = 200) {
  return new Response(s, {
    status,
    headers: {
      ...headers,
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Security-Policy':
        "default-src 'self'; script-src 'unsafe-inline' 'self'; style-src 'unsafe-inline'; connect-src 'self' data:; media-src 'self' blob:; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'"
    }
  })
}
const groupNames = ['Хіміки', 'Привиди', 'Бандити', 'Дикі', 'Вільні', 'Сектор', 'Спокій']
const categories = ['people', 'groups', 'places', 'events', 'relics', 'sector', 'mutants', 'science']
const text = (v, n) => typeof v === 'string' && v.length <= n

const validId = (id) =>
  typeof id === 'string' &&
  /^(?:note\d+|new-\d{13}|artifact-\d{1,2}|entry-[a-z0-9-]+\.html|\d{1,3})$/.test(id)
function copyCategory(e, row, state, draft) {
  if (e.cat) {
    if (!categories.includes(e.cat) || /^\d/.test(e.id)) return
    row.cat = e.cat
    if (e.artifact) {
      if (e.cat !== 'relics' || !text(e.properties || '', 5000)) return
      row.artifact = true
      row.properties = e.properties || ''
    }
  } else {
    if (
      !/^(new-|note)?\d+$/.test(e.id) ||
      !['minor', 'story', 'major', 'cause'].includes(e.kind) ||
      !Array.isArray(e.groups) ||
      (!draft && !e.groups.length) ||
      !e.groups.every((g) => groupNames.includes(g))
    )
      return
    if (!state.periods.some((p) => p.id === e.period)) return
    Object.assign(row, { period: e.period, kind: e.kind, groups: [...new Set(e.groups)] })
  }
  return true
}
function copyReferences(e, row, state) {
  if (e.photo) {
    if (!/^\/media\/[0-9a-f-]{36}$/.test(e.photo) || typeof e.photo !== 'string') return
    row.photo = e.photo
  }
  if (e.links) {
    if (
      !Array.isArray(e.links) ||
      e.links.length > 150 ||
      !e.links.every((k) => validId(k) && (state.live[k]?.cat || state.offline[k]?.cat))
    )
      return
    row.links = e.links
  }
  return true
}
function copyAudio(e, row) {
  if (e.audio !== undefined) {
    if (e.artifact || !Array.isArray(e.audio) || e.audio.length > 10) return
    row.audio = []
    for (const a of e.audio) {
      if (
        !a ||
        !text(a.title, 120) ||
        !a.title.trim() ||
        !text(a.src, 50) ||
        !/^\/media\/audio\/[a-f0-9-]{36}$/.test(a.src) ||
        !Number.isInteger(a.seconds) ||
        a.seconds < 1 ||
        a.seconds > 600 ||
        !Array.isArray(a.peaks) ||
        a.peaks.length !== 104 ||
        !a.peaks.every((x) => Number.isInteger(x) && x >= 0 && x <= 100)
      )
        return
      row.audio.push({ title: a.title.trim(), src: a.src, seconds: a.seconds, peaks: a.peaks })
    }
  }
  return true
}
function retainMetadata(e, row, existing) {
  for (const key of [
    'img',
    'order',
    'extra',
    'tail',
    'inline',
    'group',
    'aliases',
    'model',
    'source',
    'meta',
    'rails'
  ])
    if (existing?.[key] !== undefined) row[key] = existing[key]
  if (
    existing?.marker &&
    existing.period === e.period &&
    Array.isArray(e.groups) &&
    existing.groups.join() === e.groups.join()
  )
    row.marker = existing.marker
  if (existing?.period !== e.period) {
    delete row.rails
    delete row.meta
    delete row.order
  }
  if (existing?.dress !== undefined) {
    if (!text(e.dress, 6000)) return
    row.dress = e.dress
  }
  return true
}
function copyFormat(e, row) {
  if (e.format !== undefined) {
    const lines = e.body.split('\n')
    if (!Array.isArray(e.format) || e.format.length !== lines.length || lines.length > 5000) return
    let count = 0
    for (const [i, line] of e.format.entries()) {
      if (
        !Array.isArray(line) ||
        line.length !== 2 ||
        !['p', 'h2', 'h3', 'blockquote'].includes(line[0]) ||
        !Array.isArray(line[1])
      )
        return
      let length = 0
      for (const run of line[1]) {
        if (
          !Array.isArray(run) ||
          run.length !== 2 ||
          !Number.isInteger(run[0]) ||
          run[0] < 1 ||
          ![0, 1, 2, 3].includes(run[1]) ||
          ++count > 15000
        )
          return
        length += run[0]
      }
      if (length !== lines[i].length) return
    }
    row.format = e.format
  }
  return true
}
function validEntryText(e, draft) {
  if (
    !e ||
    !validId(e.id) ||
    !text(e.title, 180) ||
    (!draft && !e.title.trim()) ||
    !text(e.body, 60000) ||
    (!draft && !e.body.trim() && !e.artifact)
  )
    return
  return true
}
function clean(e, state, draft = false) {
  if (!validEntryText(e, draft)) return
  const existing = state.live[e.id] || state.drafts[e.id]
  if (!existing && !/^new-\d{13}$/.test(e.id)) return
  if (existing && (!!existing.cat !== !!e.cat || !!existing.artifact !== !!e.artifact)) return
  let row = { id: e.id, title: e.title.trim(), body: e.body }
  if (!copyFormat(e, row)) return
  if (!retainMetadata(e, row, existing)) return
  if (!copyAudio(e, row)) return
  if (!copyReferences(e, row, state)) return
  if (!copyCategory(e, row, state, draft)) return
  return row
}
TRAFFIC_CODE
function denyRequest({ allowed, path, media, get, request, h, url }) {
  if (!allowed && path !== '/api/content' && !media) return error('Доступ закрито', 403)
  if (
    !get &&
    (!allowed || request.method !== 'POST' || h.get('origin') !== url.origin || h.get('x-mars') !== 'editor')
  )
    return error('Доступ закрито', 403)
}
async function editContent(request, state, obj, bucket, email, get) {
  await ensureCredits(state)
  if (get) return json(state)
  const msg = await request.json().catch(() => null)
  if (!msg) return error('Некоректний запит')
  if (msg.rev !== state.rev) return error('Є новіші зміни. Оновіть сторінку.', 409)
  // Agent-assisted submissions retain the authenticated account for accountability.
  const visibleBefore = new Set(Object.values(state.live).map((e) => e.period))
  const actor = { kind: msg.via === 'agent' ? 'agent' : 'organizer', email }
  const failure = await applyEdit(state, msg, actor, visibleBefore, bucket)
  if (failure) return failure

  state.rev++
  for (const id of new Set(Object.values(state.live).map((e) => e.period))) {
    if (!id || visibleBefore.has(id)) continue
    const credit = state.credits[id]
    credit.published = stamp(actor)
    if (credit.created) credit.firstPublished ??= credit.published
  }
  const result = await bucket.put(stateKey, JSON.stringify(state), {
    onlyIf: obj ? { etagMatches: obj.etag } : { etagDoesNotMatch: '*' }
  })
  return result ? json(state) : error('Є новіші зміни. Оновіть сторінку.', 409)
}
async function applyEdit(state, msg, actor, visibleBefore, bucket) {
  if (msg.action === 'renamePeriod') {
    return renamePeriod(state, msg, actor, visibleBefore)
  } else if (msg.action === 'period') {
    return createPeriod(state, msg, actor)
  } else if (['unpublish', 'delete', 'discard'].includes(msg.action)) {
    return withdrawEntry(state, msg, actor)
  } else {
    return writeEntry(state, msg, actor, bucket)
  }
}
async function writeEntry(state, msg, actor, bucket) {
  const row = clean(msg.item, state, msg.action === 'save')
  if (!row || !['save', 'publish'].includes(msg.action)) return error('Перевірте поля запису')
  for (const a of row.audio || []) if (!(await bucket.head(a.src.slice(7)))) return error('Запис не знайдено')
  if (row.photo && !(await bucket.head('photos/' + row.photo.slice(7)))) return error('Фото не знайдено')
  recordRevision(state, row, state.drafts[row.id] || state.live[row.id], actor, msg.action === 'publish')
  if (msg.action === 'publish') {
    delete state.offline[row.id]
    state.live[row.id] = row
    delete state.drafts[row.id]
  } else state.drafts[row.id] = row
}
function withdrawEntry(state, msg, actor) {
  const id = msg.id
  if (!validId(id)) return error('Запис не знайдено', 404)
  const published = state.live[id]
  const credit = state.credits[id]
  if (msg.action === 'discard') {
    if (credit) {
      if (state.offline[id]) credit.draft = credit.live
      else if (!published) delete state.credits[id]
      else delete credit.draft
    }
    if (state.offline[id]) state.drafts[id] = state.offline[id]
    else delete state.drafts[id]
  } else if (msg.action === 'unpublish') {
    if (!published) return error('Запис не опубліковано')
    if (!state.drafts[id]) credit.draft = credit.live
    state.offline[id] = published
    state.drafts[id] ??= published

    delete state.live[id]
  } else {
    if (!published && !state.drafts[id]) return error('Запис не знайдено', 404)
    delete state.credits[id]
    for (const collection of [state.live, state.drafts, state.offline]) {
      delete collection[id]
      for (const e of Object.values(collection))
        if (e.links?.includes(id)) {
          e.links = e.links.filter((k) => k !== id)
          state.credits[e.id][collection === state.drafts ? 'draft' : 'live'] = stamp(actor)
        }
    }
  }
}
function createPeriod(state, msg, actor) {
  const p = msg.item
  if (!p || !text(p.label, 140) || !text(p.id, 60) || !p.label.startsWith(p.id))
    return error('Перевірте назву')
  let pair = p.id.match(/^Між іграми ([1-9]\d{0,3}) і (\d+)$/)
  if (!/^Гра [1-9]\d{0,3}$/.test(p.id) && !(pair && Number(pair[1]) + 1 === Number(pair[2])))
    return error('Перевірте номер гри')
  if (state.periods.some((x) => x.id === p.id)) return error('Період уже існує')
  const now = stamp(actor)
  state.credits[p.id] = { author: actor, live: now, created: true }
  state.periods.push({ id: p.id, label: p.label })
}
function renamePeriod(state, msg, actor, visibleBefore) {
  const p = state.periods.find((p) => p.id === msg.item?.id)
  if (
    !p ||
    !text(msg.item.label, 140) ||
    !(msg.item.label === p.id || msg.item.label.startsWith(p.id + ' · '))
  )
    return error('Перевірте назву')
  if (p.label !== msg.item.label) {
    const record = (state.credits[p.id] ??= {})
    record.live = stamp(actor)
    if (visibleBefore.has(p.id)) record.published = record.live
  }
  p.label = msg.item.label
}
async function readPhoto(path, allowed, state, bucket) {
  if (
    !/^\/media\/[a-f0-9-]{36}$/.test(path) ||
    (!allowed && !Object.values(state.live).some((e) => e.photo === path))
  )
    return error('Фото не знайдено', 404)
  const f = await bucket.get('photos/' + path.slice(7))
  return f
    ? new Response(f.body, { headers: { ...headers, 'Content-Type': 'image/webp' } })
    : error('Фото не знайдено', 404)
}
async function readAudio(path, allowed, state, bucket, h) {
  if (
    !/^\/media\/audio\/[a-f0-9-]{36}$/.test(path) ||
    (!allowed && !Object.values(state.live).some((e) => e.audio?.some((a) => a.src === path)))
  )
    return error('Запис не знайдено', 404)
  const key = path.slice(7),
    info = await bucket.head(key)
  if (!info) return error('Запис не знайдено', 404)
  const size = info.size,
    range = h.get('range')?.match(/^bytes=(\d+)-(\d*)$/)
  const offset = range ? Number(range[1]) : 0,
    end = range?.[2] ? Math.min(size - 1, Number(range[2])) : size - 1
  if (offset > end)
    return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + size } })
  const length = end - offset + 1,
    f = await bucket.get(key, { range: { offset, length } })
  return new Response(f.body, {
    status: range ? 206 : 200,
    headers: {
      ...headers,
      'Content-Type': 'audio/wav',
      'Accept-Ranges': 'bytes',
      'Content-Length': String(length),
      ...(range ? { 'Content-Range': 'bytes ' + offset + '-' + end + '/' + size } : {})
    }
  })
}
async function uploadAudio(h, request, bucket) {
  const max = 28800044
  if (+h.get('content-length') > max) return error('Запис задовгий')
  const bytes = await request.arrayBuffer()
  if (bytes.byteLength < 46 || bytes.byteLength > max || bytes.byteLength % 2)
    return error('Некоректна тривалість')
  const view = new DataView(bytes)
  if (
    view.getUint32(0) !== 0x52494646 ||
    view.getUint32(8) !== 0x57415645 ||
    view.getUint32(12) !== 0x666d7420 ||
    view.getUint32(36) !== 0x64617461 ||
    [bytes.byteLength - 8, 16, 65537, 24000, 48000, 1048578, bytes.byteLength - 44].some(
      (n, i) => view.getUint32([4, 16, 20, 24, 28, 32, 40][i], true) !== n
    )
  )
    return error('Некоректний запис')
  const id = crypto.randomUUID()
  await bucket.put('audio/' + id, new Uint8Array(bytes))
  return json({ src: '/media/audio/' + id })
}
async function uploadPhoto(h, request, bucket) {
  if (+h.get('content-length') > 3000000) return error('Фото завелике')
  let bytes = new Uint8Array(await request.arrayBuffer()),
    sig = new TextDecoder().decode(bytes.slice(0, 12))
  if (bytes.length > 3000000 || !sig.startsWith('RIFF') || !sig.endsWith('WEBP'))
    return error('Виберіть інше фото')
  const id = crypto.randomUUID()
  await bucket.put('photos/' + id, bytes)
  return json({ photo: '/media/' + id })
}
function organizerResponse(env, allowed, email) {
  const login = LOGIN_TEMPLATE
  if (!allowed && env.ACCESS_AUD)
    return html(
      login
        .replace('ACCESS_MESSAGE', '<p>Потрібен обліковий запис організатора.</p>')
        .replace('AUTH_URL', '/cdn-cgi/access/logout')
        .replace('AUTH_LABEL', 'Змінити обліковий запис'),
      403
    )
  if (!allowed)
    return html(
      login
        .replace(
          'ACCESS_MESSAGE',
          email ? '<p>Цей обліковий запис не має доступу. Увійдіть з облікового запису організатора.</p>' : ''
        )
        .replace(
          'AUTH_URL',
          email ? '/signout-with-chatgpt?return_to=/organizer' : '/signin-with-chatgpt?return_to=/organizer'
        )
        .replace('AUTH_LABEL', email ? 'Змінити обліковий запис' : 'Увійти через ChatGPT'),
      email ? 403 : 200
    )
  return html(adminPage)
}
function editorIdentity(h, env) {
  const email = h.get('oai-authenticated-user-email')?.trim().toLowerCase()
  const allowed =
    h.get('oai-authenticated-user-id') &&
    email &&
    [env.MARS_EDITOR_EMAIL, env.MARS_SECOND_EDITOR_EMAIL].some(
      (value) => value?.trim().toLowerCase() === email
    )
  return { email, allowed }
}
async function serveSite(request, env, ctx) {
  if (['GET', 'HEAD'].includes(request.method)) {
    const response = await discover(request, env, ctx)
    if (response) return response
  }
  return env.ASSETS ? env.ASSETS.fetch(request) : new Response('Not found', { status: 404 })
}
async function handle(request, env, ctx) {
  const url = new URL(request.url),
    path = url.pathname,
    h = request.headers
  if (
    ![
      '/api/visit',
      '/api/stats',
      '/organizer',
      '/organizer/',
      '/api/editor',
      '/api/content',
      '/api/photo',
      '/api/audio'
    ].includes(path) &&
    !path.startsWith('/media/')
  ) {
    return serveSite(request, env, ctx)
  }
  const { email, allowed } = editorIdentity(h, env)
  const get = request.method === 'GET',
    media = path.startsWith('/media/')
  if (path === '/api/visit') return record(request, env.BUCKET, allowed)
  if (path === '/api/stats')
    return allowed && get ? traffic(env.BUCKET, url.searchParams.get('range')) : error('Доступ закрито', 403)
  if (path.startsWith('/organizer')) {
    return organizerResponse(env, allowed, email)
  }
  const denied = denyRequest({ allowed, path, media, get, request, h, url })
  if (denied) return denied
  const bucket = env.BUCKET
  if (path === '/api/photo' && !get) {
    return uploadPhoto(h, request, bucket)
  }
  if (path === '/api/audio' && !get) {
    return uploadAudio(h, request, bucket)
  }
  const { state, obj } = await load(bucket)
  if (media && path.startsWith('/media/audio/')) {
    return readAudio(path, allowed, state, bucket, h)
  }
  if (media) {
    return readPhoto(path, allowed, state, bucket)
  }
  if (path === '/api/content')
    return json({
      live: Object.fromEntries(
        Object.entries(state.live).map(([id, e]) => [
          id,
          { ...e, links: e.links?.filter((k) => state.live[k]) }
        ])
      ),
      periods: state.periods.filter((p) => Object.values(state.live).some((e) => e.period === p.id))
    })
  if (path !== '/api/editor') return error('Метод недоступний', 405)
  return editContent(request, state, obj, bucket, email, get)
}
export default {
  async fetch(request, env, ctx) {
    try {
      return await handle(request, env, ctx)
    } catch {
      return error('Сховище тимчасово недоступне. Спробуйте ще раз.', 503)
    }
  }
}
