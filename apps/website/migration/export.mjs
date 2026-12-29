import { namespace, shardName } from './fence.mjs'
// For a trusted maintenance handler only. The operator supplies the public key,
// never the HTTP client. Drain source writers before starting this stream.
const encoder = new TextEncoder()
const stateKey = 'organizer/state-v2.json'

function metadata(item) {
  const sorted = (values) =>
    Object.fromEntries(Object.entries(values ?? {}).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
  return {
    key: item.key,
    size: item.size,
    etag: item.etag,
    version: item.version,
    httpMetadata: sorted(item.httpMetadata),
    customMetadata: sorted(item.customMetadata)
  }
}

async function inventory(bucket) {
  const rows = new Map()
  const cursors = new Set()
  let cursor
  do {
    const page = await bucket.list({ cursor, limit: 500, include: ['httpMetadata', 'customMetadata'] })
    for (const item of page.objects) {
      if (
        !/^(organizer|audio|photos|traffic|handoff)\//.test(item.key) ||
        rows.has(item.key) ||
        !item.etag ||
        !Number.isSafeInteger(item.size) ||
        item.size < 0
      )
        throw Error('Unexpected source inventory')
      rows.set(item.key, metadata(item))
    }
    if (!page.truncated) break
    cursor = page.cursor
    if (!cursor || cursors.has(cursor)) throw Error('Invalid inventory cursor')
    cursors.add(cursor)
  } while (true)
  if (!rows.has(stateKey)) throw Error('Missing CRM state')
  return rows
}

function checkHandoff(rows, run) {
  const buffered = [...rows.values()].filter((item) => item.key.startsWith('handoff/'))
  if (!run && !buffered.length) return
  if (!run || !buffered.length) throw Error('Missing or unexpected handoff')
  const prefix = namespace(run)
  for (const item of buffered) {
    const shard = shardName(item.key, prefix)
    if ((rows.get(shard)?.etag ?? 'absent') !== item.customMetadata.base) throw Error('Invalid handoff shard')
  }
}

async function frame(key, bytes, index) {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: encoder.encode(String(index)) },
    key,
    bytes
  )
  const data = new Uint8Array(16 + encrypted.byteLength)
  new DataView(data.buffer).setUint32(0, encrypted.byteLength)
  data.set(iv, 4)
  data.set(new Uint8Array(encrypted), 16)
  return data
}

export async function* exportSnapshot(bucket, recipient, run) {
  const alg = recipient?.algorithm
  if (
    recipient?.type !== 'public' ||
    alg?.name !== 'RSA-OAEP' ||
    alg.modulusLength !== 3072 ||
    alg.hash?.name !== 'SHA-256'
  )
    throw Error('Expected RSA-OAEP 3072 SHA-256 public key')
  const rows = await inventory(bucket)
  checkHandoff(rows, run)
  const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt'])
  yield new Uint8Array(await crypto.subtle.wrapKey('raw', key, recipient, 'RSA-OAEP'))
  // The existing reader requires every listed frame. Withhold the state
  // frame until the final inventory matches so interrupted copies fail closed.
  const ordered = [...rows.values()].filter((item) => item.key !== stateKey).concat(rows.get(stateKey))
  yield await frame(key, encoder.encode(JSON.stringify(ordered)), 0)
  let index = 0
  for (const item of ordered) {
    const source = await bucket.get(item.key)
    if (!source || JSON.stringify(metadata(source)) !== JSON.stringify(item))
      throw Error('Source object changed')
    const bytes = await source.arrayBuffer()
    if (bytes.byteLength !== item.size) throw Error('Incomplete source object')
    if (item.key === stateKey) {
      const final = await inventory(bucket)
      if (
        rows.size !== final.size ||
        ordered.some((row) => JSON.stringify(final.get(row.key)) !== JSON.stringify(row))
      )
        throw Error('Source inventory changed')
    }
    yield await frame(key, bytes, ++index)
  }
}

// Backpressure keeps the number of buffered objects bounded. A failed read
// errors the stream instead of completing a partial download.
export function snapshotStream(bucket, recipient, run) {
  const frames = exportSnapshot(bucket, recipient, run)
  return new ReadableStream({
    async pull(controller) {
      const frame = await frames.next()
      if (frame.done) controller.close()
      else controller.enqueue(frame.value)
    },
    async cancel() {
      await frames.return()
    }
  })
}
