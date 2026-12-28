import { buffer } from 'node:stream/consumers'

export function archiveDestination(bucket, mode) {
  return {
    list: (opts) => bucket.list(opts),
    get: (k) => bucket.get(k),
    async put(k, stream, opts) {
      if (mode !== 'restore') throw Error('Missing destination object')
      return bucket.put(k, new Uint8Array(await buffer(stream)), opts)
    }
  }
}
