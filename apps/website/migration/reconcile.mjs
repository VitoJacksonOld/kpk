import { namespace, shardName } from './fence.mjs'

// Only after draining all Sites writers, before accepting any destination writes.
// Each buffered object is a full replacement, never a delta.
export async function reconcile(bucket, run) {
  const prefix = namespace(run)
  const page = await bucket.list({ prefix: 'handoff/', limit: 32 })
  if (page.truncated) throw Error('Unexpected maintenance volume')
  const plan = []
  for (const item of page.objects) {
    const shard = shardName(item.key, prefix)
    const buffered = await bucket.get(item.key)
    const base = buffered?.customMetadata?.base
    if (!base || buffered.etag !== item.etag) throw Error('Buffer changed')
    const raw = await buffered.arrayBuffer()
    const data = JSON.parse(new TextDecoder().decode(raw))
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw Error('Invalid traffic shard')
    const current = await bucket.head(shard)
    const done = current?.etag === item.etag && current?.customMetadata?.base === base
    if (!done && (current?.etag ?? 'absent') !== base) throw Error('Source changed')
    plan.push({
      item,
      shard,
      raw,
      done,
      base,
      httpMetadata: buffered.httpMetadata,
      customMetadata: buffered.customMetadata
    })
  }
  for (const { shard, raw, done, base, httpMetadata, customMetadata } of plan) {
    if (done) continue
    const onlyIf = base === 'absent' ? { etagDoesNotMatch: '*' } : { etagMatches: base }
    if (!(await bucket.put(shard, raw, { onlyIf, httpMetadata, customMetadata })))
      throw Error('Source conflict')
  }
  for (const { item, shard } of plan) {
    if (
      (await bucket.head(shard))?.etag !== item.etag ||
      (await bucket.head(item.key))?.version !== item.version
    )
      throw Error('Verification failed')
  }
  // R2 delete has no conditional mode. The source must stay sealed throughout.
  if (plan.length) await bucket.delete(plan.map(({ item }) => item.key))
  if ((await bucket.list({ prefix: 'handoff/', limit: 1 })).objects.length) throw Error('Incomplete cleanup')
  return plan.length
}
