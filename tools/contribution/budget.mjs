import { readFileSync, statSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { join } from 'node:path'
import assert from 'node:assert/strict'
export function budget(root) {
  const bundle = Buffer.concat(
    ['app.js', 'app.css', 'sw.js', 'index.html'].map((f) => readFileSync(join(root, f)))
  )
  const assets = JSON.parse(readFileSync(join(root, 'sw.js'), 'utf8').match(/const ASSETS = (\{[^}]+\})/)[1])
  const files = Object.keys(assets)
  for (const name of ['manifest.webmanifest', 'lib/qr.js', 'icons/icon-192.png'])
    assert.ok(files.includes(name), name)
  const bytes = files.reduce((n, f) => {
    assert.ok(!f.includes('..') && !f.startsWith('/'), f)
    const size = statSync(join(root, f)).size
    assert.ok(size > 0, f)
    return n + size
  }, 0)
  const compressed = gzipSync(bundle).length
  console.log({ shell: bundle.length, compressed, assets: files.length, bytes })
  assert.ok(bundle.length <= 680000 && compressed <= 200000 && bytes <= 4500000, 'Offline budget exceeded')
}
