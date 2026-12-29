import { reconcile } from './reconcile.mjs'
// Temporary Sites entry only. The Sites platform supplies both identity headers.
// Never expose this handler directly on an untrusted HTTP origin.
import { snapshotStream } from './export.mjs'
import { fence, namespace } from './fence.mjs'
const origin = 'https://mars.kyiv.ua'
const headers = {
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy': "default-src 'none'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"
}
function unavailable() {
  return new Response('Технічна перерва. Спробуйте пізніше.', {
    status: 503,
    headers: { ...headers, 'Retry-After': '60' }
  })
}
function denied() {
  return new Response('Forbidden', { status: 403, headers })
}
function owner(request, env) {
  const email = request.headers.get('oai-authenticated-user-email')?.trim().toLowerCase()
  return (
    email &&
    request.headers.get('oai-authenticated-user-id')?.trim() &&
    email === env.MARS_EDITOR_EMAIL?.trim().toLowerCase()
  )
}
export function maintenance(site, { phase, run, expires, recipient }) {
  const prefix = namespace(run)
  if (phase === 'buffer') return fence(site, run)
  if (!['sealed', 'rollback'].includes(phase) || !Number.isSafeInteger(expires))
    throw Error('Invalid maintenance settings')
  return {
    async fetch(request, env) {
      const url = new URL(request.url)
      if (url.origin !== origin) return denied()
      if (!['/organizer', '/api/editor'].includes(url.pathname)) return unavailable()
      if (Date.now() >= expires || !owner(request, env) || url.search) return denied()
      if (url.pathname === '/organizer' && request.method === 'GET') {
        return new Response(
          phase === 'rollback'
            ? `<!doctype html><html lang="uk"><meta charset="utf-8"><title>Відновлення</title><form method="post" action="/api/editor"><button name="rollback" value="${run}">Відновити статистику ${run}</button></form></html>`
            : '<!doctype html><html lang="uk"><meta charset="utf-8"><title>Перенесення CRM</title><form method="post" action="/api/editor"><button name="download" value="1">Завантажити зашифровану копію</button></form></html>',
          { headers: { ...headers, 'Content-Type': 'text/html; charset=utf-8' } }
        )
      }
      if (
        url.pathname !== '/api/editor' ||
        request.method !== 'POST' ||
        request.headers.get('Origin') !== origin ||
        request.headers.get('Sec-Fetch-Site') !== 'same-origin' ||
        request.headers.get('Content-Type') !== 'application/x-www-form-urlencoded'
      )
        return denied()
      if (phase === 'rollback') {
        if ((await request.text()) !== 'rollback=' + run) return denied()
        try {
          const restored = await reconcile(env.BUCKET, run)
          return Response.json({ restored }, { headers })
        } catch {
          return new Response('Recovery incomplete', { status: 409, headers })
        }
      }
      const key = await crypto.subtle.importKey(
        'jwk',
        recipient,
        { name: 'RSA-OAEP', hash: 'SHA-256' },
        false,
        ['wrapKey']
      )
      const bucket = env.BUCKET
      const page = await bucket.list({ prefix, limit: 1 })
      const buffered = page.objects.length > 0
      const name = buffered ? 'handoff-' + run : 'ordinary'
      return new Response(snapshotStream(bucket, key, buffered ? run : undefined), {
        headers: {
          ...headers,
          'Content-Type': 'application/octet-stream',
          'Content-Disposition': 'attachment; filename="mars-' + name + '.bin"'
        }
      })
    }
  }
}
