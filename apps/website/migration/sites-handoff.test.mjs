import { spawnSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { createHash, generateKeyPairSync } from 'node:crypto'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { Miniflare, convertV4MiniflareOptions } from 'miniflare'
import { buildMaintenance } from './sites-build.mjs'
import { maintenance } from './sites-source.mjs'
import { openArchive } from './archive.mjs'
import { copySnapshot } from './copy.mjs'
import { archiveDestination } from './destination.mjs'

const out = await mkdtemp(join(tmpdir(), 'handoff-test-'))
const site = resolve(process.argv[2] || '.')
const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 3072 })
const pem = publicKey.export({ format: 'pem', type: 'spki' })
const run = 'test-2030'
const origin = 'https://mars.kyiv.ua'
const email = 'owner@example.test'
const auth = { 'oai-authenticated-user-email': email, 'oai-authenticated-user-id': '1' }
const form = {
  ...auth,
  origin,
  'sec-fetch-site': 'same-origin',
  'content-type': 'application/x-www-form-urlencoded'
}
const options = (phase) =>
  convertV4MiniflareOptions({
    workers: [
      {
        name: 'test',
        modules: true,
        modulesRoot: out,
        scriptPath: join(out, phase + '.mjs'),
        compatibilityDate: '2026-01-01',
        r2Buckets: ['BUCKET', 'TARGET'],
        bindings: { MARS_EDITOR_EMAIL: email, MARS_SECOND_EDITOR_EMAIL: 'other@example.test' }
      }
    ]
  })
let runtime
try {
  const expiry = Date.now() + 600000
  await assert.rejects(buildMaintenance(site, out, run, pem, Date.now() - 1000), /expiry/)
  await assert.rejects(buildMaintenance(site, out, run, 'wrong', expiry), /public SPKI/)
  await buildMaintenance(site, out, run, pem, expiry)
  runtime = new Miniflare(options('buffer'))
  const source = await runtime.getR2Bucket('BUCKET')
  const call = (path, headers = {}, method = 'GET', host = origin) =>
    runtime.dispatchFetch(host + path, { headers, method })
  const stateKey = 'organizer/state-v2.json'
  const state = { schema: 2, readingVersion: 5, rev: 17, live: {}, drafts: {}, periods: [], offline: {} }
  await source.put(stateKey, JSON.stringify(state))
  const original = (await source.head(stateKey)).etag
  assert.equal((await call('/api/content')).status, 200)
  for (const path of ['/api/editor', '/api/photo', '/api/audio'])
    assert.equal((await call(path, form, 'POST')).status, 503)
  const bot = await call('/', { 'user-agent': 'Googlebot' })
  assert.equal(bot.status, 200)
  const rows = await source.list({ prefix: 'handoff/' + run + '/' })
  assert.equal(rows.objects.length, 1)
  const bufferedKey = rows.objects[0].key
  const shard = bufferedKey.slice(('handoff/' + run + '/').length)
  assert.equal(await source.head(shard), null)
  await runtime.setOptions(options('sealed'))
  const frozen = await runtime.getR2Bucket('BUCKET')
  assert.equal((await frozen.head(stateKey)).etag, original)
  assert.equal((await call('/api/visit', form, 'POST')).status, 503)
  assert.equal((await call('/')).status, 503)
  const page = await call('/organizer', auth)
  assert.equal(page.status, 200)
  assert.match(await page.text(), /method="post"/)
  for (const changes of [
    { 'oai-authenticated-user-email': 'other@example.test' },
    { 'oai-authenticated-user-id': '' },
    { origin: 'https://other.test' },
    { 'sec-fetch-site': 'cross-site' },
    { 'content-type': 'application/json' }
  ]) {
    assert.equal((await call('/api/editor', { ...form, ...changes }, 'POST')).status, 403)
  }
  assert.equal((await call('/api/editor', form, 'POST', 'https://other.test')).status, 403)
  assert.equal((await call('/api/editor', form)).status, 403)
  assert.equal((await call('/api/editor?key=other', form, 'POST')).status, 403)
  const expired = maintenance(null, { phase: 'sealed', run, expires: 1 })
  assert.equal((await expired.fetch(new Request(origin + '/'), {})).status, 503)
  assert.equal(
    (await expired.fetch(new Request(origin + '/organizer', { headers: auth }), { MARS_EDITOR_EMAIL: email }))
      .status,
    403
  )
  const download = async () => {
    const response = await call('/api/editor', form, 'POST')
    assert.equal(response.status, 200)
    assert.match(response.headers.get('cache-control'), /no-store/)
    return response
  }
  const prior = 'traffic/v1/2025-01-01/agents'
  const before = (await frozen.put(prior, '{"bot":1}')).etag
  const saved = 'handoff/' + run + '/' + prior
  await frozen.put(saved, '{"bot":2}', { customMetadata: { base: before } })
  const result = await download()
  assert.match(result.headers.get('content-disposition'), /handoff-test-2030/)
  const raw = Buffer.from(await result.arrayBuffer())
  const snapshot = openArchive(raw, privateKey, run)
  const file = join(out, 'private-fixture.bin')
  const key = join(out, 'private-fixture.pem')
  await writeFile(key, privateKey.export({ format: 'pem', type: 'pkcs8' }), { mode: 0o600 })
  const check = async (bytes, id, objects) => {
    await writeFile(file, bytes)
    const proc = spawnSync(process.execPath, ['migration/rehearse.mjs', file, key], {
      encoding: 'utf8',
      env: { ...process.env, MARS_HANDOFF_RUN: id },
      timeout: 30000
    })
    if (!objects) {
      assert.equal(proc.status, 1)
      assert.equal(proc.stdout, '')
      assert.match(proc.stderr, /Local rehearsal failed/)
      assert.doesNotMatch(proc.stderr, /private-fixture|organizer|traffic/)
      return
    }
    assert.equal(proc.status, 0, proc.stderr)
    const report = JSON.parse(proc.stdout)
    assert.equal(report.objects, objects)
    assert.equal(report.revision, state.rev)
    assert.equal(report.archiveSha256, createHash('sha256').update(bytes).digest('hex'))
    assert.ok(report.bytes > 0)
  }
  await check(raw, run, 3)
  await check(raw, 'other-run')
  await check(raw, '')
  await check(raw.subarray(0, -1), run)
  const target = await runtime.getR2Bucket('TARGET')
  await copySnapshot(snapshot, archiveDestination(target, 'restore'))
  assert.deepEqual(await (await target.get(stateKey)).json(), state)
  assert.deepEqual(await (await target.get(shard)).json(), { Googlebot: 1 })
  assert.equal(await target.head(bufferedKey), null)
  await runtime.setOptions(options('rollback'))
  const rollback = await runtime.getR2Bucket('BUCKET')
  const submit = (headers = form, body = 'rollback=' + run) =>
    runtime.dispatchFetch(origin + '/api/editor', { method: 'POST', headers, body })
  assert.equal((await call('/')).status, 503)
  assert.equal((await submit(form, 'download=1')).status, 403)
  assert.equal((await submit({ ...form, 'oai-authenticated-user-email': 'other@example.test' })).status, 403)
  await rollback.put(shard, '{"new":1}')
  assert.equal((await submit()).status, 409)
  assert.equal((await rollback.head(prior)).etag, before)
  assert.ok(await rollback.head(bufferedKey))
  await rollback.delete(shard)
  await rollback.put('handoff/other-run/' + prior, '{}', { customMetadata: { base: 'absent' } })
  assert.equal((await submit()).status, 409)
  await rollback.delete('handoff/other-run/' + prior)
  // Simulate interruption after replacing the first shard but before cleanup.
  await rollback.put(prior, '{"bot":2}')
  assert.equal((await submit()).status, 409)
  await rollback.put(prior, '{"bot":2}', { customMetadata: { base: before } })
  assert.deepEqual(await (await submit()).json(), { restored: 2 })
  assert.deepEqual(await (await submit()).json(), { restored: 0 })
  assert.deepEqual(await (await rollback.get(prior)).json(), { bot: 2 })
  assert.deepEqual(await (await rollback.get(shard)).json(), { Googlebot: 1 })
  assert.equal((await rollback.head(stateKey)).etag, original)
  assert.equal(await rollback.head(bufferedKey), null)
  await runtime.setOptions(options('sealed'))
  const empty = await download()
  assert.match(empty.headers.get('content-disposition'), /ordinary/)
  const ordinary = Buffer.from(await empty.arrayBuffer())
  await check(ordinary, '', 3)
  await check(ordinary, run)
  await copySnapshot(
    openArchive(ordinary, privateKey),
    archiveDestination(await runtime.getR2Bucket('TARGET'), 'verify')
  )
  assert.deepEqual(await (await openArchive(ordinary, privateKey).get(stateKey)).json(), state)
  console.log('Sites maintenance build, owner access, encrypted download and isolated recovery passed')
} finally {
  await runtime?.dispose()
  await rm(out, { recursive: true, force: true })
}
