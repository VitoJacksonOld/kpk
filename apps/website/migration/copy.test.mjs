import { getPlatformProxy } from 'wrangler'
import assert from 'node:assert/strict'
import { copySnapshot } from './copy.mjs'
const mf = await getPlatformProxy({ configPath: 'migration/test.jsonc', persist: false })
try {
  const { SOURCE: source, TARGET: target } = mf.env
  const run = () => copySnapshot(source, target)
  await assert.rejects(run, /invalid CRM/)
  for (const entry of [{ photo: '/media/test' }, { audio: [{ src: '/media/audio/test' }] }]) {
    await source.put(
      'organizer/state-v2.json',
      JSON.stringify({
        schema: 2,
        rev: 41,
        live: {},
        drafts: {},
        offline: { prior: entry }
      })
    )
    await assert.rejects(run, /Broken media/)
    assert.equal((await target.list()).objects.length, 0)
  }
  await source.put(
    'organizer/state-v2.json',
    JSON.stringify({
      schema: 2,
      rev: 42,
      offline: { prior: { photo: '/media/test', audio: [{ src: '/media/audio/test' }] } },
      live: { a: { photo: '/media/test' } },
      drafts: { b: { audio: [{ src: '/media/audio/test' }] } }
    })
  )
  await assert.rejects(run, /Broken media/)
  await source.put('photos/test', new Uint8Array([1, 2, 3]), { httpMetadata: { contentType: 'image/webp' } })
  await source.put('audio/test', new Uint8Array([9, 0, 255]), { customMetadata: { test: 'true' } })
  await source.put('organizer/backups/before-reading-1.json', '{}')
  await source.put('traffic/v1/2026-01-01/0', '{}')
  const readOnly = { list: (opts) => target.list(opts), get: (key) => target.get(key) }
  const plan = (baseline) => copySnapshot(source, readOnly, { baseline, planOnly: true })
  const first = await plan()
  assert.equal((await target.list()).objects.length, 0)
  const result = await run()
  assert.deepEqual(first, { ...result, create: 5, replace: 0, unchanged: 0 })
  assert.deepEqual(await plan(), { ...result, create: 0, replace: 0, unchanged: 5 })
  assert.equal(result.objects, 5)
  assert.deepEqual(await run(), result)
  const changing = {
    list: (opts) => target.list(opts),
    async get(key) {
      if (key === 'organizer/state-v2.json') await target.put('photos/test', 'changed')
      return target.get(key)
    }
  }
  await assert.rejects(copySnapshot(source, changing), /Destination inventory changed/)
  await target.delete('photos/test')
  assert.deepEqual(await run(), result)
  const baseline = mf.env.BASELINE
  await copySnapshot(source, baseline)
  const update = () => copySnapshot(source, target, { baseline })
  await source.put('audio/new', 'new recording')
  const traffic = 'traffic/v1/2026-01-01/0'
  await source.put(traffic, '{"views":2}')
  const planned = await plan(baseline)
  assert.deepEqual([planned.create, planned.replace, planned.unchanged], [1, 1, 4])
  assert.equal(await target.head('audio/new'), null)
  assert.equal(await (await target.get(traffic)).text(), '{}')
  await assert.rejects(() => plan(), /Destination verification failed/)
  await target.put(traffic, '{"views":3}')
  await assert.rejects(() => plan(baseline), /Independent destination change/)
  await target.put(traffic, '{}')
  await source.put(traffic, '{}')
  for (const key of ['photos/test', 'audio/test', 'organizer/backups/before-reading-1.json']) {
    const before = await baseline.get(key)
    const bytes = await before.arrayBuffer()
    const metadata = { httpMetadata: before.httpMetadata, customMetadata: before.customMetadata }
    await source.put(key, new Uint8Array(bytes.byteLength).fill(77), metadata)
    await assert.rejects(() => plan(baseline), /Immutable object changed/)
    await assert.rejects(update, /Immutable object changed/)
    assert.deepEqual(await (await target.get(key)).arrayBuffer(), bytes)
    assert.equal(await target.head('audio/new'), null)
    await source.put(key, bytes, metadata)
  }
  await source.delete('audio/new')
  await target.put('audio/test', 'other')
  await source.put('audio/earlier', 'missing from destination')
  await assert.rejects(run, /Destination verification failed before resume/)
  assert.equal(await target.head('audio/earlier'), null)
  await source.delete('audio/earlier')
  await assert.rejects(run, /Destination verification failed/)
  assert.equal(await (await target.get('audio/test')).text(), 'other')
  console.log('Synthetic bucket transfer, media, history, traffic, resume and conflict checks passed')
} finally {
  await mf.dispose()
}
