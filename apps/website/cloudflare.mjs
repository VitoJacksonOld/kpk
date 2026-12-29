// @ts-check
import { createRemoteJWKSet, jwtVerify } from 'jose'
import site from './dist/server/index.js'

/**
 * @typedef {{head:(key:string)=>Promise<{size:number}|null>,get:(key:string)=>Promise<unknown>,put:(key:string,value:unknown)=>Promise<unknown>}} Bucket
 * @typedef {{BUCKET:Bucket,ASSETS:{fetch:(request:Request)=>Promise<Response>},CRM_READY?:string,ACCESS_AUD?:string,ACCESS_ISSUER?:string,MARS_EDITOR_EMAIL?:string,MARS_SECOND_EDITOR_EMAIL?:string}} Bindings
 */
/** @typedef {(issuer:string)=>CryptoKey|ReturnType<typeof createRemoteJWKSet>} Resolver */
/** @type {Map<string,ReturnType<typeof createRemoteJWKSet>>} */
const keys = new Map()
function certificates(issuer) {
  const key = keys.get(issuer) ?? createRemoteJWKSet(new URL('/cdn-cgi/access/certs', issuer))
  keys.set(issuer, key)
  return key
}

// Only the generated Sites handler sees the legacy identity headers.
/** @param {Resolver} [resolve] */
export function gateway(resolve = certificates, { ownerOnly = false } = {}) {
  return {
    /** @param {Request} request
     * @param {Bindings} env
     * @param {unknown} ctx */
    async fetch(request, env, ctx) {
      // Guard the original first-read seed until the destination is verified.
      if (
        env.CRM_READY !== 'yes' ||
        !env.ACCESS_AUD ||
        !env.ACCESS_ISSUER ||
        !env.MARS_EDITOR_EMAIL?.trim()
      ) {
        return new Response('Service unavailable', { status: 503, headers: { 'Cache-Control': 'no-store' } })
      }
      const headers = new Headers(request.headers)
      headers.delete('oai-authenticated-user-email')
      headers.delete('oai-authenticated-user-id')
      const issuer = env.ACCESS_ISSUER
      const audience = env.ACCESS_AUD
      async function authenticate(headers, issuer, audience, editors) {
        const token =
          headers.get('cf-access-jwt-assertion') ||
          headers.get('cookie')?.match(/(?:^|;\s*)CF_Authorization=([^;]+)/)?.[1]
        if (token && audience && /^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(issuer)) {
          try {
            const key = resolve(issuer)
            const options = {
              issuer,
              audience,
              algorithms: ['RS256'],
              requiredClaims: ['exp', 'sub', 'email']
            }
            const { payload } =
              typeof key === 'function'
                ? await jwtVerify(token, key, options)
                : await jwtVerify(token, key, options)
            if (
              typeof payload.email === 'string' &&
              typeof payload.sub === 'string' &&
              payload.sub &&
              payload.email.trim() &&
              editors.includes(payload.email.trim().toLowerCase())
            ) {
              headers.set('oai-authenticated-user-email', payload.email)
              headers.set('oai-authenticated-user-id', payload.sub)
            }
          } catch {
            // Invalid or expired sessions have public access only.
          }
        }
      }
      const editors = [env.MARS_EDITOR_EMAIL.trim().toLowerCase()]
      const second = env.MARS_SECOND_EDITOR_EMAIL?.trim().toLowerCase()
      if (!ownerOnly && second) editors.push(second)
      await authenticate(headers, issuer, audience, editors)
      if (ownerOnly && !headers.get('oai-authenticated-user-id')) {
        return new Response('Forbidden', { status: 403, headers: { 'Cache-Control': 'private, no-store' } })
      }
      if (!(await env.BUCKET.head('organizer/state-v2.json'))?.size)
        return new Response('Service unavailable', { status: 503, headers: { 'Cache-Control': 'no-store' } })
      const path = new URL(request.url).pathname
      const response = await site.fetch(new Request(request, { headers }), env, ctx)
      if (
        headers.has('oai-authenticated-user-id') ||
        path.startsWith('/organizer') ||
        path.startsWith('/api/') ||
        path.startsWith('/media/')
      ) {
        const result = new Response(response.body, response)
        result.headers.set('Cache-Control', 'private, no-store')
        return result
      }
      return response
    }
  }
}
export default gateway()
