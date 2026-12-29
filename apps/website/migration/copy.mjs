// Offline maintenance only. Never import into the public Worker.
// Source and target implement the Workers R2 bucket API. Use a fresh destination.
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { isDeepStrictEqual } from 'node:util'

async function inventory(bucket) {
  const rows = new Map()
  let cursor
  do {
    const result = await bucket.list({ cursor, limit: 500 })
    for (const { key, etag, size } of result.objects) {
      if (rows.has(key)) throw Error('Inventory changed during pagination')
      rows.set(key, { etag, size })
    }
    cursor = result.truncated ? result.cursor : undefined
  } while (cursor)
  return rows
}

async function read(bucket, key) {
  const object = await bucket.get(key)
  if (!object) throw Error('Missing object')
  const hash = createHash('sha256')
  let size = 0
  for await (const chunk of object.body) {
    hash.update(chunk)
    size += chunk.length
  }
  return {
    etag: object.etag,
    data: {
      size,
      hash: hash.digest('hex'),
      httpMetadata: object.httpMetadata,
      customMetadata: object.customMetadata
    }
  }
}

// Incremental mode requires a separate immutable copy of the last common
// snapshot. Fence both writers and keep the target offline until verification.
function checkMedia(state, initial) {
  for (const collection of [state.live, state.drafts, state.offline ?? {}]) {
    for (const row of Object.values(collection)) {
      for (const path of [row.photo, ...(row.audio || []).map((a) => a.src)].filter(Boolean)) {
        const key = path.startsWith('/media/audio/') ? path.slice(7) : 'photos/' + path.slice(7)
        if (!initial.has(key)) throw Error('Broken media reference in CRM')
      }
    }
  }
}
export async function copySnapshot(source, destination, { baseline, planOnly = false } = {}) {
  const initial = await inventory(source)
  const stateKey = 'organizer/state-v2.json'
  const state = await (await source.get(stateKey))?.json()
  if (state?.schema !== 2 || !Number.isSafeInteger(state.rev) || !state.live || !state.drafts)
    throw Error('Missing or invalid CRM state')
  checkMedia(state, initial)
  const existing = await inventory(destination)
  for (const key of existing.keys()) if (!initial.has(key)) throw Error('Unexpected destination data')
  const replacements = new Map()
  if (baseline) {
    async function planReplacement() {
      if (baseline === source || baseline === destination) throw Error('Independent baseline required')
      const original = await inventory(baseline)
      const prior = await (await baseline.get(stateKey))?.json()
      if (prior?.schema !== 2 || !Number.isSafeInteger(prior.rev) || state.rev < prior.rev)
        throw Error('Missing baseline or older source revision')
      for (const key of original.keys()) {
        if (!initial.has(key) || !existing.has(key)) throw Error('Missing baseline object')
      }
      // Reject divergent histories before writing even the first new object.
      async function compareHistories() {
        for (const key of existing.keys()) {
          const current = await read(destination, key)
          const incoming = await read(source, key)
          const priorData = original.has(key) ? (await read(baseline, key)).data : undefined
          if (priorData && !isDeepStrictEqual(incoming.data, priorData)) {
            if (key === stateKey) {
              if (state.rev === prior.rev) throw Error('Conflicting CRM revision')
            } else if (!key.startsWith('traffic/')) throw Error('Immutable object changed')
          }
          if (isDeepStrictEqual(current.data, incoming.data)) continue
          if (!priorData || !isDeepStrictEqual(current.data, priorData))
            throw Error('Independent destination change')
          replacements.set(key, current.etag)
        }
      }
      await compareHistories()

      assert.deepEqual(await inventory(baseline), original, 'Baseline changed')
      assert.deepEqual(await inventory(source), initial, 'Source changed during preflight')
      assert.deepEqual(await inventory(destination), existing, 'Destination changed during preflight')
    }
    await planReplacement()
  } else if (existing.size && existing.size < initial.size) {
    // Partial restore. Check every existing object before adding missing keys.
    for (const key of existing.keys()) {
      if (!isDeepStrictEqual((await read(destination, key)).data, (await read(source, key)).data))
        throw Error('Destination verification failed before resume')
    }
    assert.deepEqual(await inventory(source), initial, 'Source changed during preflight')
    assert.deepEqual(await inventory(destination), existing, 'Destination changed during preflight')
  }
  let bytes = 0
  const verified = new Map()
  // State becomes available only after referenced objects are present.
  async function copyObject(key) {
    if (!existing.has(key) || replacements.has(key)) {
      const src = await source.get(key)
      if (src?.etag !== initial.get(key).etag) throw Error('Source changed')
      const result = await destination.put(key, src.body, {
        onlyIf: replacements.has(key) ? { etagMatches: replacements.get(key) } : { etagDoesNotMatch: '*' },
        httpMetadata: src.httpMetadata,
        customMetadata: src.customMetadata
      })
      if (!result) throw Error('Concurrent destination write')
    }
  }
  for (const key of [...initial.keys()].filter((k) => k !== stateKey).concat(stateKey)) {
    const { data: expected } = await read(source, key)
    if (planOnly && (!existing.has(key) || replacements.has(key))) {
      bytes += expected.size
      continue
    }
    await copyObject(key)
    const actual = await read(destination, key)
    assert.deepEqual(actual.data, expected, 'Destination verification failed')
    verified.set(key, { etag: actual.etag, size: actual.data.size })
    bytes += expected.size
  }
  assert.deepEqual(await inventory(source), initial, 'Source changed during copy')
  if (planOnly) {
    assert.deepEqual(await inventory(destination), existing, 'Destination changed during planning')
    return {
      revision: state.rev,
      objects: initial.size,
      bytes,
      create: initial.size - existing.size,
      replace: replacements.size,
      unchanged: existing.size - replacements.size
    }
  }
  assert.deepEqual(await inventory(destination), verified, 'Destination inventory changed')
  return { revision: state.rev, objects: initial.size, bytes }
}
