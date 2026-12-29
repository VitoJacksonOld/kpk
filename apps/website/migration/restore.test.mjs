import { generateKeyPairSync, createHash } from 'node:crypto'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { backup } from './cloudflare-backup.mjs'
import { openArchive } from './archive.mjs'
import { archiveDestination } from './destination.mjs'
import assert from 'node:assert/strict'
import { getPlatformProxy } from 'wrangler'
import { generateKeyPair, SignJWT } from 'jose'
import site from '../dist/server/index.js'
import { gateway } from '../cloudflare.mjs'
import { candidate } from '../candidate.mjs'
import { copySnapshot } from './copy.mjs'
import { fence, sealedView } from './fence.mjs'

// Both endpoints are local. The source uses the Sites identity contract.
// The destination receives a signed synthetic Access session.
const proxy = await getPlatformProxy({ configPath: 'migration/test.jsonc', persist: false })
try {
  const { SOURCE, TARGET } = proxy.env
  const origin = 'https://example.test'
  const email = 'editor@example.test'
  const issuer = 'https://example.cloudflareaccess.com'
  const { privateKey, publicKey } = await generateKeyPair('RS256')
  const token = await new SignJWT({ email })
    .setSubject('editor')
    .setIssuer(issuer)
    .setAudience('test')
    .setExpirationTime('5m')
    .setProtectedHeader({ alg: 'RS256' })
    .sign(privateKey)
  const target = gateway(() => publicKey)
  function client(worker, env, auth) {
    return async (path, { body, publicRead = false, status = 200, headers = {} } = {}) => {
      const req = new Request(origin + path, {
        method: body ? 'POST' : 'GET',
        headers: { origin, 'x-mars': 'editor', ...(!publicRead && auth), ...headers },
        body: body instanceof Uint8Array ? body : JSON.stringify(body)
      })
      const r = await worker.fetch(req, { ...env, MARS_EDITOR_EMAIL: email })
      if (path.startsWith('/api/stats?') && r.status === 202) {
        assert.equal((await r.clone().json()).building, true)
      } else assert.equal(r.status, status, path)
      return r
    }
  }
  const before = client(
    site,
    { BUCKET: SOURCE },
    { 'oai-authenticated-user-id': '1', 'oai-authenticated-user-email': email }
  )
  const after = client(
    target,
    { BUCKET: TARGET, CRM_READY: 'yes', ACCESS_AUD: 'test', ACCESS_ISSUER: issuer },
    { 'cf-access-jwt-assertion': token }
  )
  const editor = '/api/editor'
  const wav = new Uint8Array(48044)
  const fields = [
    0x46464952, 48036, 0x45564157, 0x20746d66, 16, 65537, 24000, 48000, 1048578, 0x61746164, 48000
  ]
  fields.forEach((x, i) => new DataView(wav.buffer).setUint32(i * 4, x, true))
  const { src } = await (await before('/api/audio', { body: wav })).json()
  const item = {
    id: 'new-1234567890123',
    cat: 'people',
    title: 'Test',
    body: 'published',
    audio: [{ title: 'Recording', src, seconds: 1, peaks: Array(104).fill(10) }]
  }
  await before(editor, { body: { action: 'save', rev: 1, item } })
  await before(editor, { body: { action: 'publish', rev: 2, item } })
  const draft = { action: 'save', rev: 3, item: { ...item, body: 'draft-only' } }
  await before(editor, { body: draft })
  await before('/api/visit', {
    publicRead: true,
    status: 204,
    headers: { 'x-mars': 'metrics' },
    body: {
      browser: crypto.randomUUID(),
      session: crypto.randomUUID(),
      type: 'page',
      key: 'index',
      source: 'telegram',
      device: 'mobile'
    }
  })
  const stats = '/api/stats?range=week'
  async function readStats(call) {
    for (let i = 0; i < 128; i++) {
      const result = await (await call(stats)).json()
      if (!result.building) return result
    }
    assert.fail('Stats backfill did not finish')
  }
  const report = await readStats(before)
  assert.equal(report.visitors, 1)
  const snapshot = await (await before(editor)).json()
  assert.ok(JSON.stringify(snapshot).includes('draft-only'))
  await copySnapshot(SOURCE, proxy.env.BASELINE)
  await copySnapshot(SOURCE, TARGET)
  const untouched = async () => (await TARGET.list()).objects.map((o) => [o.key, o.etag])
  const initialObjects = await untouched()
  const preview = client(
    candidate(() => publicKey),
    { BUCKET: TARGET, CRM_READY: 'yes', ACCESS_AUD: 'test', ACCESS_ISSUER: issuer },
    { 'cf-access-jwt-assertion': token }
  )
  assert.deepEqual(await (await preview(editor)).json(), snapshot)
  assert.deepEqual(await readStats(preview), report)
  await preview(editor, { body: draft, status: 405 })
  assert.deepEqual(await untouched(), initialObjects)
  assert.deepEqual(await (await after(editor)).json(), snapshot)
  assert.deepEqual(await readStats(after), report)
  await after(editor, { publicRead: true, status: 403 })
  await after(editor, { body: draft, status: 409 })
  const content = await (await after('/api/content', { publicRead: true })).json()
  assert.deepEqual(content, await (await before('/api/content', { publicRead: true })).json())
  assert.equal(content.live[item.id].body, 'published')
  assert.ok(!JSON.stringify(content).includes('draft-only'))
  const audio = await after(src, { publicRead: true, headers: { range: 'bytes=10-109' }, status: 206 })
  assert.deepEqual(new Uint8Array(await audio.arrayBuffer()), wav.slice(10, 110))
  await after(editor, { body: { ...draft, action: 'publish', rev: 4 } })
  assert.equal(
    (await (await after('/api/content', { publicRead: true })).json()).live[item.id].body,
    'draft-only'
  )
  assert.deepEqual(await (await before(editor)).json(), snapshot)
  // Rehearse returning to the previous handler after new writes on the destination.
  await after('/api/visit', {
    publicRead: true,
    status: 204,
    headers: { 'x-mars': 'metrics' },
    body: {
      browser: crypto.randomUUID(),
      session: crypto.randomUUID(),
      type: 'page',
      key: 'index',
      source: 'telegram',
      device: 'desktop'
    }
  })
  const updatedStats = await readStats(after)
  assert.equal(updatedStats.visitors, 2)
  const updated = await (await after(editor)).json()
  const { RECOVERY } = proxy.env
  await copySnapshot(proxy.env.BASELINE, RECOVERY)
  const folder = await mkdtemp(join(tmpdir(), 'mars-recovery-'))
  try {
    const path = join(folder, 'after.bin')
    const pair = generateKeyPairSync('rsa', { modulusLength: 3072 })
    const pem = pair.publicKey.export({ format: 'pem', type: 'spki' })
    const digest = await backup(TARGET, pem, path)
    await assert.rejects(backup(TARGET, pem, path), { code: 'EEXIST' })
    const raw = await readFile(path)
    assert.equal(createHash('sha256').update(raw).digest('hex'), digest)
    const archive = openArchive(raw, pair.privateKey)
    const options = { baseline: proxy.env.BASELINE }
    const plan = await copySnapshot(archive, archiveDestination(RECOVERY, 'plan'), {
      ...options,
      planOnly: true
    })
    assert.ok(plan.replace > 0)
    await copySnapshot(proxy.env.BASELINE, archiveDestination(RECOVERY, 'verify'))
    const restored = await copySnapshot(archive, archiveDestination(RECOVERY, 'restore'), options)
    assert.deepEqual(await copySnapshot(TARGET, archiveDestination(RECOVERY, 'verify')), restored)
  } finally {
    await rm(folder, { recursive: true, force: true })
  }
  const recovered = client(
    site,
    { BUCKET: RECOVERY },
    { 'oai-authenticated-user-id': '1', 'oai-authenticated-user-email': email }
  )
  assert.deepEqual(await (await recovered(editor)).json(), updated)
  assert.deepEqual(await readStats(recovered), updatedStats)
  assert.equal(
    (await (await recovered('/api/content', { publicRead: true })).json()).live[item.id].body,
    'draft-only'
  )
  assert.deepEqual(new Uint8Array(await (await recovered(src, { publicRead: true })).arrayBuffer()), wav)
  await recovered(editor, { body: draft, status: 409 })
  assert.deepEqual(await (await before(editor)).json(), snapshot)
  console.log('Reverse restore preserved new publication, traffic, media and stale-write protection')
  const rollback = () => copySnapshot(TARGET, SOURCE, { baseline: proxy.env.BASELINE })
  await TARGET.put('organizer/backups/recovery.json', '{}')
  const collision = 'traffic/v1/2026-01-01/0'
  await TARGET.put(collision, 'incoming')
  await SOURCE.put(collision, 'independent')
  await assert.rejects(rollback, /Independent destination change/)
  assert.equal(await SOURCE.head('organizer/backups/recovery.json'), null)
  assert.deepEqual(await (await before(editor)).json(), snapshot)
  await SOURCE.delete(collision)
  await TARGET.delete(collision)
  const done = await rollback()
  assert.deepEqual(await rollback(), done)
  assert.deepEqual(await (await before(editor)).json(), updated)
  assert.deepEqual(await readStats(before), updatedStats)
  assert.deepEqual(new Uint8Array(await (await before(src, { publicRead: true })).arrayBuffer()), wav)
  console.log('Populated rollback rejected divergence, preserved new records and tolerated retries')
  await copySnapshot(SOURCE, proxy.env.SEALED)
  const frozen = client(
    fence(site, 'rehearsal-01'),
    { BUCKET: SOURCE },
    { 'oai-authenticated-user-id': '1', 'oai-authenticated-user-email': email }
  )
  const original = async () =>
    (await SOURCE.list()).objects.filter((o) => !o.key.startsWith('handoff/')).map((o) => [o.key, o.etag])
  const untouchedRows = await original()
  for (const path of [editor, '/api/photo', '/api/audio']) await frozen(path, { body: draft, status: 503 })
  assert.deepEqual(await (await frozen(editor)).json(), updated)
  const visit = {
    browser: crypto.randomUUID(),
    session: crypto.randomUUID(),
    type: 'page',
    key: 'index',
    source: 'direct',
    device: 'mobile'
  }
  await Promise.all(
    [1, 2].map(() =>
      frozen('/api/visit', { publicRead: true, status: 204, headers: { 'x-mars': 'metrics' }, body: visit })
    )
  )
  await frozen('/', { publicRead: true, headers: { 'user-agent': 'Googlebot' } })
  const buffered = await readStats(frozen)
  assert.equal(buffered.views, updatedStats.views + 2)
  assert.equal(buffered.visitors, updatedStats.visitors + 1)
  assert.equal(buffered.agents.Googlebot, (updatedStats.agents.Googlebot || 0) + 1)
  assert.deepEqual(await original(), untouchedRows)
  await assert.rejects(copySnapshot(sealedView(SOURCE, 'wrong-run'), proxy.env.SEALED), /Unexpected handoff/)
  const sealed = sealedView(SOURCE, 'rehearsal-01')
  const transfer = () => copySnapshot(sealed, proxy.env.SEALED, { baseline: TARGET })
  const receipt = await transfer()
  assert.deepEqual(await transfer(), receipt)
  assert.deepEqual(
    await readStats(
      client(
        site,
        { BUCKET: proxy.env.SEALED },
        { 'oai-authenticated-user-id': '1', 'oai-authenticated-user-email': email }
      )
    ),
    buffered
  )
  const agent = (await SOURCE.list({ prefix: 'handoff/rehearsal-01/' })).objects.find((o) =>
    o.key.endsWith('/agents')
  )
  await SOURCE.put(agent.key.slice('handoff/rehearsal-01/'.length), '{"Googlebot":7}')
  await assert.rejects(transfer, /Source shard changed/)
  console.log('Editorial freeze and concurrent visit and bot handoff passed')
  const { MIDNIGHT, MORNING } = proxy.env
  const identity = { 'oai-authenticated-user-id': '1', 'oai-authenticated-user-email': email }
  const setup = client(site, { BUCKET: MIDNIGHT }, identity)
  await setup(editor)
  const boundary = fence(site, 'kyiv-midnight')
  const during = client(boundary, { BUCKET: MIDNIGHT }, identity)
  const clock = Date.now
  try {
    const midnight = Date.parse('2026-12-26T00:00:00+02:00')
    Date.now = () => midnight - 1000
    const track = () =>
      during('/api/visit', { publicRead: true, status: 204, headers: { 'x-mars': 'metrics' }, body: visit })
    await track()
    let finished = false
    const bot = await boundary.fetch(
      new Request(origin + '/', { headers: { 'user-agent': 'Googlebot' } }),
      { BUCKET: MIDNIGHT },
      {
        waitUntil(task) {
          task.then(() => {
            finished = true
          })
        }
      }
    )
    assert.equal(bot.status, 200)
    assert.equal(finished, true)
    assert.equal(
      (await (await MIDNIGHT.get('handoff/kyiv-midnight/traffic/v1/2026-12-25/agents')).json()).Googlebot,
      1
    )
    Date.now = () => midnight + 1000
    await track()
    const report = await readStats(during)
    assert.deepEqual(
      report.days.slice(-2).map((d) => [d.day, d.views]),
      [
        ['2026-12-25', 1],
        ['2026-12-26', 1]
      ]
    )
    assert.equal(report.agents.Googlebot, 1)
    assert.equal(report.visitors, 1)
    assert.equal(report.sessions, 1)
    await copySnapshot(sealedView(MIDNIGHT, 'kyiv-midnight'), MORNING)
    assert.deepEqual(await readStats(client(site, { BUCKET: MORNING }, identity)), report)
  } finally {
    Date.now = clock
  }
  console.log('Kyiv midnight and scheduled bot handoff passed')
  console.log('Synthetic Sites to Cloudflare CRM restore, isolation, publishing, media and analytics passed')
} finally {
  await proxy.dispose()
}
