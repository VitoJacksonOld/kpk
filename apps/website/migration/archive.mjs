import { privateDecrypt, createDecipheriv, constants } from 'node:crypto'
import { sealedView } from './fence.mjs'

// Reader for the encrypted organizer download. Nothing is written to disk.
export function openArchive(raw, privateKey, run) {
  const key = privateDecrypt(
    {
      key: privateKey,
      padding: constants.RSA_PKCS1_OAEP_PADDING,
      oaepHash: 'sha256'
    },
    raw.subarray(0, 384)
  )
  let offset = 384,
    frame = 0
  function next() {
    const length = raw.readUInt32BE(offset)
    const start = offset + 16
    if (length < 16 || start + length > raw.length) throw Error('Invalid frame')
    const decipher = createDecipheriv('aes-256-gcm', key, raw.subarray(offset + 4, start))
    decipher.setAAD(Buffer.from(String(frame++)))
    offset = start + length
    decipher.setAuthTag(raw.subarray(offset - 16, offset))
    return Buffer.concat([decipher.update(raw.subarray(start, offset - 16)), decipher.final()])
  }
  const objects = JSON.parse(next())
  if (!Array.isArray(objects)) throw Error('Invalid inventory')
  const files = new Map()
  for (const item of objects) {
    const bytes = next()
    if (
      typeof item.key !== 'string' ||
      !(/^(organizer|audio|photos|traffic)\//.test(item.key) || (run && item.key.startsWith('handoff/'))) ||
      files.has(item.key) ||
      !item.etag ||
      bytes.length !== item.size
    )
      throw Error('Invalid object')
    item.httpMetadata ??= {}
    item.customMetadata ??= {}
    if (item.httpMetadata.cacheExpiry) item.httpMetadata.cacheExpiry = new Date(item.httpMetadata.cacheExpiry)
    files.set(item.key, {
      ...item,
      get body() {
        return new Blob([bytes]).stream()
      },
      json: async () => JSON.parse(bytes)
    })
  }
  if (offset !== raw.length || !files.has('organizer/state-v2.json')) throw Error('Incomplete inventory')
  const bucket = {
    list: async () => ({ objects, truncated: false }),
    get: async (key) => files.get(key),
    head: async (key) => files.get(key)
  }
  if (!run) return bucket
  if (!objects.some((item) => item.key.startsWith('handoff/'))) throw Error('Missing handoff data')
  return sealedView(bucket, run)
}
