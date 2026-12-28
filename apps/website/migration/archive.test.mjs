import assert from 'node:assert/strict'
import { constants, createCipheriv, generateKeyPairSync, publicEncrypt, randomBytes } from 'node:crypto'
import { openArchive } from './archive.mjs'
import { copySnapshot } from './copy.mjs'
import { getPlatformProxy } from 'wrangler'
import { archiveDestination } from './destination.mjs'

// Synthetic, disposable keys and records only.
const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 3072 })
const key = randomBytes(32)
const wrapped = publicEncrypt(
  { key: publicKey, oaepHash: 'sha256', padding: constants.RSA_PKCS1_OAEP_PADDING },
  key
)
function frame(value, index) {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key, iv)
  cipher.setAAD(Buffer.from(String(index)))
  const payload = Buffer.concat([cipher.update(value), cipher.final(), cipher.getAuthTag()])
  const length = Buffer.alloc(4)
  length.writeUInt32BE(payload.length)
  return Buffer.concat([length, iv, payload])
}
const record = Buffer.from('{"schema":2,"rev":1,"live":{},"drafts":{}}')
const item = { key: 'organizer/state-v2.json', size: record.length, etag: 'example' }
const counts = Buffer.from('{"Googlebot":2}')
const pack = (items) =>
  Buffer.concat([
    wrapped,
    frame(JSON.stringify(items), 0),
    ...items.map((entry, i) => frame(entry.etag === 'new' ? counts : record, i + 1))
  ])
const valid = pack([item])
const source = openArchive(valid, privateKey)
assert.equal((await source.list()).objects.length, 1)
assert.deepEqual(await (await source.get(item.key)).json(), JSON.parse(record))
const damaged = Buffer.from(valid)
damaged[damaged.length - 1] ^= 1
for (const invalid of [
  damaged,
  valid.subarray(0, -1),
  Buffer.concat([valid, Buffer.alloc(1)]),
  pack([item, item]),
  pack([{ ...item, size: 0 }]),
  pack([{ ...item, key: 'unrelated/file' }])
]) {
  assert.throws(() => openArchive(invalid, privateKey))
}
console.log('Encrypted archive reader and incomplete snapshot rejection passed')
const run = 'test-2026'
const shard = { ...item, key: 'traffic/v1/2026-12-25/agents' }
const buffered = {
  ...item,
  key: 'handoff/' + run + '/' + shard.key,
  etag: 'new',
  size: counts.length,
  customMetadata: { base: shard.etag }
}
const handoff = pack([item, shard, buffered])
assert.throws(() => openArchive(handoff, privateKey), /Invalid object/)
assert.throws(() => openArchive(valid, privateKey, run), /Missing handoff/)
const view = openArchive(handoff, privateKey, run)
const rows = await view.list({ limit: 500 })
assert.deepEqual(
  rows.objects.map((o) => o.key),
  [item.key, shard.key]
)
assert.equal((await view.get(shard.key)).etag, 'new')
assert.deepEqual(await (await view.get(shard.key)).json(), { Googlebot: 2 })
for (const bad of [
  pack([item, buffered]),
  pack([item, shard, { ...buffered, customMetadata: {} }]),
  pack([item, shard, { ...buffered, key: 'handoff/other-run/' + shard.key }])
]) {
  await assert.rejects(
    copySnapshot(openArchive(bad, privateKey, run), {}),
    /Source shard changed|Unexpected handoff/
  )
}
console.log('Encrypted handoff selection and source conflict checks passed')
const proxy = await getPlatformProxy({ configPath: 'migration/test.jsonc', persist: false })
try {
  const target = archiveDestination(proxy.env.TARGET, 'restore')
  const baseline = openArchive(pack([item, shard]), privateKey)
  await copySnapshot(baseline, target)
  const receipt = await copySnapshot(view, target, { baseline })
  assert.equal(receipt.objects, 2)
  const restored = await target.get(shard.key)
  assert.deepEqual(await restored.json(), { Googlebot: 2 })
  assert.deepEqual(restored.customMetadata, buffered.customMetadata)
  assert.equal(await proxy.env.TARGET.head(buffered.key), null)
  assert.deepEqual(
    await copySnapshot(openArchive(handoff, privateKey, run), archiveDestination(proxy.env.TARGET, 'verify')),
    receipt
  )
} finally {
  await proxy.dispose()
}
