import assert from 'node:assert/strict'
import { unstable_dev, getPlatformProxy } from 'wrangler'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const persistTo = await mkdtemp(join(tmpdir(), 'mars-worker-'))
const proxy = await getPlatformProxy({
  configPath: 'wrangler.jsonc',
  persist: { path: join(persistTo, 'v3') }
})
try {
  const seed = await import('./dist/server/index.js')
  const r = await seed.default.fetch(new Request('https://example.test/api/content'), proxy.env)
  assert.equal(r.status, 200)
} finally {
  await proxy.dispose()
}
const worker = await unstable_dev('cloudflare.mjs', {
  config: 'wrangler.jsonc',
  ip: '127.0.0.1',
  port: 0,
  local: true,
  persist: true,
  persistTo,
  vars: {
    CRM_READY: 'yes',
    ACCESS_ISSUER: 'https://test.cloudflareaccess.com',
    ACCESS_AUD: 'synthetic',
    MARS_EDITOR_EMAIL: 'editor@example.test'
  },
  experimental: { disableExperimentalWarning: true }
})
try {
  for (const [path, status, type] of [
    ['/', 200, 'text/html'],
    ['/api/content', 200, 'application/json'],
    ['/about', 200, 'text/html'],
    ['/sitemap.xml', 200, 'xml'],
    ['/robots.txt', 200, 'text/plain'],
    ['/site.js', 200, 'javascript'],
    ['/organizer', 403],
    ['/api/editor', 403],
    ['/api/stats', 403],
    ['/api/photo', 403],
    ['/api/audio', 403],
    ['/dist/server/index.js', 404],
    ['/.openai/hosting.json', 404]
  ]) {
    const r = await worker.fetch(path, {
      headers: { 'oai-authenticated-user-id': '123', 'oai-authenticated-user-email': 'editor@example.test' }
    })
    assert.equal(r.status, status, path)
    if (type) assert.ok(r.headers.get('content-type')?.includes(type), path)
    const body = await r.text()
    if (path === '/organizer') assert.ok(body.includes('/cdn-cgi/access/logout'))
    if (path === '/') assert.ok(!body.includes('BASE_ROWS'))
  }
  console.log('Local Worker routing, assets, synthetic R2 and anonymous isolation passed')
} finally {
  await worker.stop()
  await rm(persistTo, { recursive: true, force: true })
}
