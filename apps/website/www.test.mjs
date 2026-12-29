import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import worker from './www.mjs'

for (const method of ['GET', 'HEAD']) {
  for (const path of ['/', '/organizer', '/entry-42?lang=uk&x=%2B', '//other.example/path', '/%D0%9C']) {
    const response = await worker.fetch(new Request('http://www.mars.kyiv.ua:8080' + path, { method }))
    assert.equal(response.status, 302)
    assert.equal(response.headers.get('location'), 'https://mars.kyiv.ua' + path)
    assert.equal(response.headers.get('cache-control'), 'no-store')
  }
}
for (const host of ['mars.kyiv.ua', 'pda.mars.kyiv.ua', 'www.mars.kyiv.ua.example']) {
  assert.equal((await worker.fetch(new Request('https://' + host + '/'))).status, 404)
}
const post = await worker.fetch(new Request('https://www.mars.kyiv.ua/api/editor', { method: 'POST' }))
assert.equal(post.status, 405)
assert.equal(post.headers.has('location'), false)
console.log('Canonical www redirect and host isolation passed')

const cfg = JSON.parse(readFileSync(new URL('./wrangler.www.jsonc', import.meta.url), 'utf8'))
assert.equal(cfg.account_id, '7bbfef3b7d4c76808c67d3566e725efc')
assert.deepEqual(cfg.routes, [{ pattern: 'www.mars.kyiv.ua/*', zone_name: 'mars.kyiv.ua' }])
assert.equal(cfg.workers_dev, false)
assert.equal(cfg.preview_urls, false)
