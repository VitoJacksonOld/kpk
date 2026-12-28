// @ts-check
import { gateway } from './cloudflare.mjs'

// Pre-cutover only. Even an authenticated session cannot edit the snapshot.
/** @param {import('./cloudflare.mjs').Resolver} [resolve] */
export function candidate(resolve) {
  const app = gateway(resolve, { ownerOnly: true })
  return {
    /** @param {Request} request
     * @param {import('./cloudflare.mjs').Bindings} env
     * @param {unknown} ctx */
    async fetch(request, env, ctx) {
      if (!['GET', 'HEAD'].includes(request.method)) {
        return new Response('Read-only rehearsal', {
          status: 405,
          headers: { Allow: 'GET, HEAD', 'Cache-Control': 'no-store' }
        })
      }
      const bucket = env.BUCKET
      /** @type {import("./cloudflare.mjs").Bucket & {readOnly:true}} */
      const readOnly = {
        readOnly: true,
        get: (...args) => bucket.get(...args),
        head: (...args) => bucket.head(...args),
        // The analytics handler calculates derived records while serving GETs.
        // Discard cache writes. Never acknowledge editorial state changes.
        async put(key) {
          if (!key.startsWith('traffic/')) throw Error('Read-only storage')
          return null
        }
      }
      return app.fetch(request, { ...env, BUCKET: readOnly }, ctx)
    }
  }
}
export default candidate()
