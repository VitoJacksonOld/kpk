import assert from 'node:assert/strict'
import { mkdtemp, rm, copyFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { unstable_dev, getPlatformProxy } from 'wrangler'
import { generateKeyPairSync } from 'node:crypto'
import { exportSnapshot } from './export.mjs'
import { openArchive } from './archive.mjs'
import { copySnapshot } from './copy.mjs'
import { archiveDestination } from './destination.mjs'

const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 3072 })
const recipient = publicKey.toCryptoKey({ name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['wrapKey'])
const proxy = await getPlatformProxy({ configPath: 'migration/test.jsonc', persist: false })
try {
  const { SOURCE: source, TARGET: target, RECOVERY: recovery } = proxy.env
  const state = 'organizer/state-v2.json'
  const shard = 'traffic/v1/2026-12-25/agents'
  const run = 'test-2026'
  const buffered = 'handoff/' + run + '/' + shard
  const reader = { list: (opts) => source.list({ ...opts, limit: 2 }), get: (key) => source.get(key) }
  const collect = async (bucket = reader, id, recipientKey = recipient) =>
    Buffer.concat(await Array.fromAsync(exportSnapshot(bucket, recipientKey, id)))
  await assert.rejects(collect(), /Missing CRM/)
  await source.put(
    state,
    JSON.stringify({
      schema: 2,
      rev: 24,
      live: { a: { photo: '/media/poster' } },
      drafts: { b: { audio: [{ src: '/media/audio/story' }] } }
    })
  )
  await source.put('photos/poster', new Uint8Array([1, 2]), { httpMetadata: { contentType: 'image/webp' } })
  await source.put('audio/story', new Uint8Array([0, 255]), { customMetadata: { credit: 'synthetic' } })
  await source.put('organizer/backups/test', '{}')
  const original = await source.put(shard, '{"bot":1}')
  const raw = await collect()
  const copy = openArchive(raw, privateKey)
  const result = await copySnapshot(copy, archiveDestination(target, 'restore'))
  assert.equal(result.revision, 24)
  assert.equal(result.objects, 5)
  assert.deepEqual(await copySnapshot(reader, archiveDestination(target, 'verify')), result)
  assert.equal((await target.head('photos/poster')).httpMetadata.contentType, 'image/webp')
  assert.deepEqual((await target.head('audio/story')).customMetadata, { credit: 'synthetic' })
  await assert.rejects(collect(reader, run), /Missing or unexpected handoff/)
  await source.put(buffered, '{"bot":2}', { customMetadata: { base: original.etag } })
  await assert.rejects(collect(), /Missing or unexpected handoff/)
  await assert.rejects(collect(reader, 'other-run'), /Unexpected handoff/)
  const active = openArchive(await collect(reader, run), privateKey, run)
  await copySnapshot(active, archiveDestination(recovery, 'restore'))
  assert.equal(await recovery.head(buffered), null)
  assert.deepEqual(await (await recovery.get(shard)).json(), { bot: 2 })
  await source.put(shard, '{"bot":3}')
  await assert.rejects(collect(reader, run), /Invalid handoff/)
  await source.delete(buffered)
  const chunks = []
  const changing = {
    ...reader,
    async get(key) {
      if (key === state) await source.put('photos/late', 'late')
      return source.get(key)
    }
  }
  await assert.rejects(async () => {
    for await (const chunk of exportSnapshot(changing, recipient)) chunks.push(chunk)
  }, /inventory changed/)
  assert.throws(() => openArchive(Buffer.concat(chunks), privateKey))
  await assert.rejects(collect({ ...reader, get: async () => null }), /object changed/)
  await assert.rejects(
    collect({ ...reader, list: async () => ({ objects: [], truncated: true, cursor: 'same' }) }),
    /cursor/
  )
  await source.put('unknown/file', '{}')
  await assert.rejects(collect(), /Unexpected source/)
  console.log('Encrypted source export, restore, buffered traffic and interrupted snapshot checks passed')
} finally {
  await proxy.dispose()
}

// Only the disposable local Worker has this fixture route.
const dir = await mkdtemp(join(tmpdir(), 'crm-export-'))
try {
  for (const name of ['export.mjs', 'fence.mjs']) await copyFile('migration/' + name, join(dir, name))
  const entry = join(dir, 'fixture.mjs')
  await writeFile(
    entry,
    `
 import {snapshotStream} from './export.mjs'
 export default {async fetch(request,env){
 const key=await crypto.subtle.importKey('jwk',JSON.parse(env.FIXTURE_KEY),{name:'RSA-OAEP',hash:'SHA-256'},false,['wrapKey'])
 await env.SOURCE.put('organizer/state-v2.json',JSON.stringify({schema:2,rev:9,live:{},drafts:{}}))
 await env.SOURCE.put('photos/test',new Uint8Array([9,8,7]),{customMetadata:{credit:'fixture'},httpMetadata:{contentType:'image/jpeg'}})
 return new Response(snapshotStream(env.SOURCE,key))
 }}
 `
  )
  const dev = await unstable_dev(entry, {
    config: 'migration/test.jsonc',
    ip: '127.0.0.1',
    port: 0,
    local: true,
    persist: false,
    vars: { FIXTURE_KEY: JSON.stringify(publicKey.export({ format: 'jwk' })) },
    experimental: { disableExperimentalWarning: true }
  })
  try {
    const response = await dev.fetch('/')
    assert.equal(response.status, 200)
    const decoded = openArchive(Buffer.from(await response.arrayBuffer()), privateKey)
    assert.equal((await (await decoded.get('organizer/state-v2.json')).json()).rev, 9)
    const photo = await decoded.get('photos/test')
    assert.equal(photo.customMetadata.credit, 'fixture')
    assert.equal(photo.httpMetadata.contentType, 'image/jpeg')
    assert.deepEqual([...(await new Response(photo.body).bytes())], [9, 8, 7])
    console.log('Local Workers runtime encrypted stream passed')
  } finally {
    await dev.stop()
  }
} finally {
  await rm(dir, { recursive: true, force: true })
}
