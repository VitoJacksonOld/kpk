// @ts-check
import { gateway } from './cloudflare.mjs'

// The private candidate and production share a Worker, never a login audience.
/** @param {import('./cloudflare.mjs').Resolver} [resolve] */
export function production(resolve) {
  const app = gateway(resolve)
  return {
    /** @param {Request} request
     * @param {import('./cloudflare.mjs').Bindings & {PRODUCTION_ACCESS_AUD?:string}} env
     * @param {unknown} ctx */
    async fetch(request, env, ctx) {
      const headers = { 'Cache-Control': 'private, no-store' }
      if (new URL(request.url).origin !== 'https://mars.kyiv.ua')
        return new Response(null, { status: 404, headers })
      const audience = env.PRODUCTION_ACCESS_AUD?.trim()
      if (!audience || !env.ACCESS_AUD?.trim() || audience === env.ACCESS_AUD.trim())
        return new Response('Service unavailable', { status: 503, headers })
      return app.fetch(request, { ...env, ACCESS_AUD: audience }, ctx)
    }
  }
}
export default production()
