// Wrap the source handler after draining the previous writer. Use a fresh
// namespace for each handoff. The original snapshot stays immutable.
const daily = /^traffic\/v1\/\d{4}-\d{2}-\d{2}\/(0|1|agents)$/
export function namespace(run) {
  if (!/^[a-z0-9-]{8,64}$/.test(run) || typeof run !== 'string') throw Error('Invalid handoff')
  return 'handoff/' + run + '/'
}
export function shardName(key, prefix) {
  const shard = key.slice(prefix.length)
  if (!key.startsWith(prefix) || !daily.test(shard)) throw Error('Unexpected handoff object')
  return shard
}
export function fence(site, run) {
  const prefix = namespace(run)
  return {
    async fetch(request, env, ctx) {
      const visit = new URL(request.url).pathname === '/api/visit' && request.method === 'POST'
      if (!visit && !['GET', 'HEAD'].includes(request.method)) {
        return new Response('Maintenance', {
          status: 503,
          headers: { 'Cache-Control': 'no-store', 'Retry-After': '60' }
        })
      }
      const bucket = env.BUCKET
      const backing = new Map()
      const overlay = {
        readOnly: true,
        head: (...args) => bucket.head(...args),
        async get(key, options) {
          if (!daily.test(key)) return bucket.get(key, options)
          const buffered = await bucket.get(prefix + key, options)
          if (buffered) {
            backing.set(key, { base: buffered.customMetadata?.base, buffered: true })
            return buffered
          }
          const original = await bucket.get(key, options)
          backing.set(key, { base: original?.etag ?? 'absent' })
          return original
        },
        async put(key, data, options) {
          if (!daily.test(key) || !options?.onlyIf) throw Error('Frozen snapshot')
          // The first update is based on the source shard. Concurrent first
          // writes must race on creation, then retry against the overlay.
          const origin = backing.get(key)
          if (!origin?.base) throw Error('Missing source version')
          if (!origin.buffered) {
            if ((options.onlyIf.etagMatches ?? 'absent') !== origin.base)
              throw Error('Unexpected shard version')
            options = { ...options, onlyIf: { etagDoesNotMatch: '*' } }
          }
          return bucket.put(prefix + key, data, { ...options, customMetadata: { base: origin.base } })
        }
      }
      // Keep the runtime's lifetime extension and also finish this request's
      // scheduled analytics before the response can count as drained.
      if (!ctx?.waitUntil) return site.fetch(request, { ...env, BUCKET: overlay }, ctx)
      const pending = []
      const response = await site.fetch(
        request,
        { ...env, BUCKET: overlay },
        {
          waitUntil(task) {
            ctx.waitUntil(task)
            pending.push(task)
          }
        }
      )
      await Promise.all(pending)
      return response
    }
  }
}

// Offline copySnapshot source only. Re-enumerate both layers on every
// inventory pass so a late write invalidates verification.
export function sealedView(bucket, run) {
  const prefix = namespace(run)
  return {
    async get(key) {
      if (daily.test(key)) return (await bucket.get(prefix + key)) ?? bucket.get(key)
      return bucket.get(key)
    },
    async list({ cursor, limit }) {
      const rows = new Map()
      let page
      do {
        page = await bucket.list({ cursor: page?.cursor, include: ['customMetadata'] })
        for (const item of page.objects) {
          const key = item.key
          if (key.startsWith('handoff/')) {
            const shard = shardName(key, prefix)
            const current = await bucket.head(shard)
            if ((current?.etag ?? 'absent') !== item.customMetadata?.base)
              throw Error('Source shard changed during handoff')
            rows.set(shard, { key: shard, size: item.size, etag: item.etag })
          } else if (!rows.has(key)) rows.set(key, item)
        }
      } while (page.truncated)
      const start = Number(cursor || 0)
      const objects = [...rows.values()].slice(start, start + limit)
      return { objects, truncated: start + limit < rows.size, cursor: String(start + limit) }
    }
  }
}
