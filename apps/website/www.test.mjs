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
